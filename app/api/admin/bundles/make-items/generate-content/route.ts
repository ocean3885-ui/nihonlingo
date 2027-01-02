import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  DEFAULT_STAGE1_SENTENCE_COUNT,
  buildStage1ContentPrompt,
  buildStage1PromptDraftType,
  validateStage1ContentResult,
  type BundleGenerationFormat,
} from '@/lib/admin/bundle-items-pipeline';
import {
  generateProviderJson,
  getDefaultWordGenerationProvider,
  normalizeWordGenerationProvider,
} from '@/lib/generator';
import { createAdminClient } from '@/lib/supabase/admin';
import { listAdminDrafts } from '@/lib/supabase/services/admin-drafts';

function normalizeFormat(value: unknown): BundleGenerationFormat {
  return value === 'standard' || value === 'conversation' ? value : 'auto';
}

function normalizePreferredLevel(value: unknown): number | 'auto' {
  if (value === 'auto' || value === null || value === undefined || value === '') {
    return 'auto';
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 6 ? parsed : 'auto';
}

function normalizeSentenceCount(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return DEFAULT_STAGE1_SENTENCE_COUNT;
  return Math.max(5, Math.min(30, parsed));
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
    const categoryId = typeof body?.categoryId === 'string' ? body.categoryId.trim() : '';
    if (!categoryId) {
      return NextResponse.json({ error: '카테고리 ID가 필요합니다.' }, { status: 400 });
    }

    const provider = normalizeWordGenerationProvider(
      body?.modelProvider ?? getDefaultWordGenerationProvider()
    );
    const format = normalizeFormat(body?.format);
    const preferredLevel = normalizePreferredLevel(body?.preferredLevel);
    const sentenceCount = normalizeSentenceCount(body?.sentenceCount);
    const topicHint = typeof body?.topicHint === 'string' ? body.topicHint.trim() : '';
    const customInstructions =
      typeof body?.customInstructions === 'string' ? body.customInstructions.trim() : '';
    const promptPresetId =
      typeof body?.promptPresetId === 'string' ? body.promptPresetId.trim() : '';
    const directCustomPrompt =
      typeof body?.customPrompt === 'string' ? body.customPrompt.trim() : '';
    const underusedWords = Array.isArray(body?.underusedWords)
      ? body.underusedWords.map((w: unknown) => String(w || '').trim()).filter(Boolean)
      : [];
    const overusedWords = Array.isArray(body?.overusedWords)
      ? body.overusedWords.map((w: unknown) => String(w || '').trim()).filter(Boolean)
      : [];

    const supabase = createAdminClient();

    const [{ data: category, error: categoryError }, { data: bundles, error: bundleError }, { data: drafts, error: draftError }] =
      await Promise.all([
        supabase
          .from('bundle_category')
          .select('id, name, name_en')
          .eq('id', categoryId)
          .maybeSingle(),
        supabase
          .from('bundle')
          .select('id, title_en, description_en, created_at')
          .eq('category_id', categoryId)
          .order('created_at', { ascending: true }),
        supabase
          .from('bundle_generation_drafts')
          .select('payload')
          .eq('category_id', categoryId)
          .in('status', ['pending', 'ready'])
          .order('updated_at', { ascending: false }),
      ]);

    if (categoryError) {
      throw new Error(`카테고리 조회 실패: ${categoryError.message}`);
    }
    if (!category) {
      return NextResponse.json({ error: '카테고리를 찾을 수 없습니다.' }, { status: 404 });
    }
    if (bundleError) {
      throw new Error(`등록 번들 조회 실패: ${bundleError.message}`);
    }
    if (draftError) {
      throw new Error(`대기 번들 조회 실패: ${draftError.message}`);
    }

    const bundleList = bundles || [];
    const bundleIds = bundleList.map((b) => b.id);
    const sentencesByBundle = new Map<string, string[]>();

    if (bundleIds.length > 0) {
      const { data: bundleItems, error: itemError } = await supabase
        .from('bundle_items')
        .select('bundle_id, order_index, sentences(sentence)')
        .in('bundle_id', bundleIds)
        .order('order_index', { ascending: true });

      if (itemError) {
        throw new Error(`번들 문장 조회 실패: ${itemError.message}`);
      }

      for (const item of bundleItems || []) {
        const relation = Array.isArray(item.sentences) ? item.sentences[0] : item.sentences;
        const sentence = relation?.sentence?.trim();
        if (!sentence) continue;
        const list = sentencesByBundle.get(item.bundle_id) || [];
        list.push(sentence);
        sentencesByBundle.set(item.bundle_id, list);
      }
    }

    const registeredBundles = bundleList.map((b) => ({
      title_en: b.title_en,
      description_en: b.description_en,
      items: sentencesByBundle.get(b.id) || [],
    }));

    const pendingBundles = (drafts || []).flatMap((d) => {
      const payload = d?.payload;
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return [];
      const rec = payload as Record<string, unknown>;
      const rawItems = Array.isArray(rec.items) ? rec.items : [];
      return [
        {
          title_en: typeof rec.title_en === 'string' ? rec.title_en : '',
          description_en: typeof rec.description_en === 'string' ? rec.description_en : '',
          items: rawItems
            .map((it) => ({
              sentence:
                it && typeof it === 'object' && typeof (it as Record<string, unknown>).sentence === 'string'
                  ? String((it as Record<string, unknown>).sentence).trim()
                  : '',
            }))
            .filter((it) => it.sentence),
        },
      ];
    });

    let effectiveCustomTemplate: string | null = null;
    if (directCustomPrompt) {
      effectiveCustomTemplate = directCustomPrompt;
    } else if (promptPresetId) {
      const presets = await listAdminDrafts(user.id, buildStage1PromptDraftType(categoryId));
      const matchedPreset = presets.find((row: any) => String(row.id) === promptPresetId);
      const matchedPrompt =
        matchedPreset?.data && typeof matchedPreset.data.prompt === 'string'
          ? matchedPreset.data.prompt.trim()
          : '';
      if (!matchedPrompt) {
        return NextResponse.json(
          { error: '선택한 1단계 프롬프트 버전을 찾을 수 없습니다.' },
          { status: 404 }
        );
      }
      effectiveCustomTemplate = matchedPrompt;
    }

    const prompt = buildStage1ContentPrompt({
      categoryName: category.name_en || category.name,
      format,
      preferredLevel,
      topicHint,
      sentenceCount,
      registeredBundles,
      pendingBundles,
      underusedWords,
      overusedWords,
      customInstructions,
      customTemplate: effectiveCustomTemplate,
    });

    const rawResult = await generateProviderJson(
      provider,
      prompt,
      '일본어 교육 커리큘럼 설계자이자 에디터로서 순수 JSON 객체만 반환하세요.'
    );

    const stage1 = validateStage1ContentResult(rawResult, {
      preferredLevel,
      format,
    });

    const existingSentences = new Set(
      [
        ...registeredBundles.flatMap((b) => b.items),
        ...pendingBundles.flatMap((b) => b.items.map((i) => i.sentence)),
      ].map((s) => s.trim().toLowerCase())
    );

    const duplicateIndexes = stage1.items.flatMap((item, idx) =>
      existingSentences.has(item.sentence.trim().toLowerCase()) ? [idx] : []
    );

    return NextResponse.json({
      modelProvider: provider,
      stage1,
      duplicateIndexes,
    });
  } catch (error) {
    console.error('1단계 교육 콘텐츠 생성 오류:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
