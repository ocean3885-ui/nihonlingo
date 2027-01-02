import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  STAGE2_CHUNK_SIZE,
  STAGE2_PROMPT_DRAFT_TYPE,
  buildStage2ProcessingPrompt,
  validateAndAuditStage2Items,
  validateStage1ContentResult,
  type Stage2ProcessedResult,
} from '@/lib/admin/bundle-items-pipeline';
import {
  generateProviderJson,
  getDefaultWordGenerationProvider,
  normalizeWordGenerationProvider,
} from '@/lib/generator';
import { getAdminDraft } from '@/lib/supabase/services/admin-drafts';

function collectIndexedRows(raw: unknown): Array<{ index: number; row: Record<string, unknown> }> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const rec = raw as Record<string, unknown>;
  const list = Array.isArray(rec.items) ? rec.items : [];
  const collected: Array<{ index: number; row: Record<string, unknown> }> = [];

  for (const entry of list) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const item = entry as Record<string, unknown>;
    const idx = Number(item.index);
    if (!Number.isInteger(idx) || idx < 0) continue;
    collected.push({ index: idx, row: item });
  }

  return collected;
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
    }

    const body = await request.json();
    const provider = normalizeWordGenerationProvider(
      body?.modelProvider ?? getDefaultWordGenerationProvider()
    );
    const stage1 = validateStage1ContentResult(body?.stage1);

    let effectiveCustomTemplate: string | null = null;
    if (typeof body?.customPrompt === 'string') {
      effectiveCustomTemplate = body.customPrompt.trim() || null;
    } else if (body?.customPrompt === undefined) {
      const promptDraft = await getAdminDraft(user.id, STAGE2_PROMPT_DRAFT_TYPE);
      effectiveCustomTemplate =
        typeof promptDraft?.data?.prompt === 'string' && promptDraft.data.prompt.trim()
          ? promptDraft.data.prompt
          : null;
    }

    const indexedInputs = stage1.items.map((item, index) => ({
      index,
      sentence: item.sentence,
      translation: item.translation,
      ...(item.speaker ? { speaker: item.speaker } : {}),
    }));

    // Split Stage 2 annotation into parallel chunks for speed & output reliability
    const chunks: Array<typeof indexedInputs> = [];
    for (let i = 0; i < indexedInputs.length; i += STAGE2_CHUNK_SIZE) {
      chunks.push(indexedInputs.slice(i, i + STAGE2_CHUNK_SIZE));
    }

    const processedMap = new Map<number, Record<string, unknown>>();
    const chunkResponses = await Promise.all(
      chunks.map(async (chunk) => {
        const prompt = buildStage2ProcessingPrompt({
          items: chunk,
          customTemplate: effectiveCustomTemplate,
        });
        return generateProviderJson(
          provider,
          prompt,
          '일본어 음성학·형태소 분석·학습 데이터 QA 전문가로서 순수 JSON 객체만 반환하세요.'
        );
      })
    );

    chunkResponses.forEach((resp, chunkIdx) => {
      const chunk = chunks[chunkIdx];
      const rows = collectIndexedRows(resp);
      if (rows.length > 0) {
        rows.forEach(({ index, row }) => {
          processedMap.set(index, row);
        });
      } else if (
        resp &&
        typeof resp === 'object' &&
        Array.isArray((resp as Record<string, unknown>).items)
      ) {
        const rawList = (resp as Record<string, unknown>).items as unknown[];
        chunk.forEach((inputItem, localIdx) => {
          const fallbackRow = rawList[localIdx];
          if (fallbackRow && typeof fallbackRow === 'object' && !Array.isArray(fallbackRow)) {
            processedMap.set(inputItem.index, fallbackRow as Record<string, unknown>);
          }
        });
      }
    });

    let audit = validateAndAuditStage2Items(stage1.items, processedMap);
    let repairedCount = 0;

    // One automatic targeted repair pass for items with integrity errors
    if (audit.integrity.errorCount > 0) {
      const hintsByIndex: Record<number, string[]> = {};
      for (const issue of audit.integrity.issues) {
        if (issue.severity !== 'error') continue;
        hintsByIndex[issue.index] = hintsByIndex[issue.index] || [];
        hintsByIndex[issue.index].push(issue.message);
      }

      const failingInputs = Object.keys(hintsByIndex)
        .map((key) => Number(key))
        .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < indexedInputs.length)
        .map((idx) => indexedInputs[idx]);

      if (failingInputs.length > 0) {
        try {
          const repairPrompt = buildStage2ProcessingPrompt({
            items: failingInputs,
            repairHints: hintsByIndex,
            customTemplate: effectiveCustomTemplate,
          });
          const repairResp = await generateProviderJson(
            provider,
            repairPrompt,
            '일본어 학습 데이터 QA 전문가로서 오류 지적 사항을 모두 수정하여 순수 JSON 객체만 반환하세요.'
          );
          const repairedRows = collectIndexedRows(repairResp);
          repairedRows.forEach(({ index, row }) => {
            processedMap.set(index, row);
          });
          const previousErrorIndexes = new Set(failingInputs.map((item) => item.index));
          audit = validateAndAuditStage2Items(stage1.items, processedMap);
          const remainingErrorIndexes = new Set(
            audit.integrity.issues
              .filter((issue) => issue.severity === 'error')
              .map((issue) => issue.index)
          );
          for (const idx of previousErrorIndexes) {
            if (!remainingErrorIndexes.has(idx)) {
              repairedCount += 1;
            }
          }
        } catch (repairError) {
          console.error('2단계 정합성 자동 복구 실패:', repairError);
        }
      }
    }

    const processed: Stage2ProcessedResult = {
      title: stage1.title,
      title_en: stage1.title_en,
      description: stage1.description,
      description_en: stage1.description_en,
      learning_goal: stage1.learning_goal,
      level: stage1.level,
      ...(stage1.type === 'conversation' ? { type: 'conversation' } : {}),
      ...(stage1.speakers ? { speakers: stage1.speakers } : {}),
      target_vocabulary: stage1.target_vocabulary,
      review_summary: stage1.review_summary,
      items: audit.items,
      integrity: audit.integrity,
    };

    return NextResponse.json({
      modelProvider: provider,
      processed,
      repairedCount,
    });
  } catch (error) {
    console.error('2단계 학습 데이터 가공 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
