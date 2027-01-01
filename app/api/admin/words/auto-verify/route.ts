import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  getWordsWithDistractors,
  listWordDistractors,
  updateReviewedWordDistractors,
  updateWord,
  getWordById,
} from '@/lib/supabase/services/words';
import { generateProviderJson, normalizeWordGenerationProvider } from '@/lib/generator';
import {
  MAX_VERIFY_BATCH_SIZE,
  MIN_DISTRACTOR_COUNT,
  buildAutoVerifyPrompt,
  validateAutoVerifyAiResult,
  validateCorrectedWordData,
} from '@/lib/words/auto-verify';

function buildOriginalDataSnapshot(word: any, distractors: any[]) {
  return {
    lang_code: word.lang_code,
    word: word.word,
    reading: word.reading ?? null,
    romaji: word.romaji ?? null,
    jlpt_level: word.jlpt_level ?? null,
    kanji_info: word.kanji_info && typeof word.kanji_info === 'object' ? word.kanji_info : {},
    pos: Array.isArray(word.pos) ? word.pos : [],
    meaning_ko: word.meaning_ko,
    meaning_en: word.meaning_en,
    gender: word.gender ?? null,
    declensions: word.declensions && typeof word.declensions === 'object' ? word.declensions : {},
    conjugations: word.conjugations && typeof word.conjugations === 'object' ? word.conjugations : {},
    difficulty: word.difficulty || 1,
    distractors: distractors.map((d: any) => ({
      id: d.id,
      word: d.distractor,
      meaning_ko: d.meaning_ko,
      meaning_en: d.meaning_en,
    })),
  };
}

// POST: AI 단어 및 오답 스캔 검수 결과 생성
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

    const { wordIds, modelProvider } = await request.json();
    if (!Array.isArray(wordIds) || wordIds.length === 0) {
      return NextResponse.json({ error: '검수할 단어 ID 배열이 유효하지 않습니다.' }, { status: 400 });
    }
    if (wordIds.length > MAX_VERIFY_BATCH_SIZE) {
      return NextResponse.json(
        { error: `검수 단위는 최대 ${MAX_VERIFY_BATCH_SIZE}개입니다.` },
        { status: 400 }
      );
    }
    if (wordIds.some((id) => !Number.isInteger(Number(id)) || Number(id) <= 0)) {
      return NextResponse.json({ error: '검수할 단어 ID는 양의 정수여야 합니다.' }, { status: 400 });
    }

    // 1. 단어 정보, 연결 예문 문맥 및 혼동 어휘 데이터 조회
    const words = await getWordsWithDistractors(wordIds);
    if (words.length === 0) {
      return NextResponse.json({ error: '검수 대상 단어를 찾을 수 없습니다.' }, { status: 404 });
    }

    // 2. 사용할 AI Provider 선정
    const fallbackProvider = process.env.GEMINI_API_KEY ? 'gemini' : 'deepseek';
    const provider = normalizeWordGenerationProvider(modelProvider ?? fallbackProvider);

    // 3. 각 단어별 병렬 LLM 검수 호출
    const results = await Promise.all(
      words.map(async (word) => {
        const originalDistractors = Array.isArray(word.words_distractor) ? word.words_distractor : [];
        const contextSentences = Array.isArray(word.context_sentences) ? word.context_sentences : [];
        try {
          const targetDistractorCount = Math.max(originalDistractors.length, MIN_DISTRACTOR_COUNT);
          const missingDistractorCount = targetDistractorCount - originalDistractors.length;
          const prompt = buildAutoVerifyPrompt({
            word,
            distractors: originalDistractors.map((d: any) => ({
              id: d.id,
              word: d.distractor,
              meaning_ko: d.meaning_ko,
              meaning_en: d.meaning_en,
            })),
            contextSentences,
            targetDistractorCount,
          });

          const rawAiResult = await generateProviderJson(
            provider,
            prompt,
            '일본어 교육 및 사전 편집자로서 JSON 형식으로만 응답하세요.'
          );
          const aiResult = validateAutoVerifyAiResult(rawAiResult, {
            sourceWord: word.word,
            expectedDistractorCount: targetDistractorCount,
            requiresCorrectedData: missingDistractorCount > 0,
            langCode: word.lang_code,
          });

          return {
            id: word.id,
            status: aiResult.status,
            reason: aiResult.reason,
            context_sentences: contextSentences,
            original_data: buildOriginalDataSnapshot(word, originalDistractors),
            corrected_data: aiResult.corrected_data,
          };
        } catch (err: any) {
          console.error(`단어 검수 중 오류 발생 (ID: ${word.id}):`, err);
          return {
            id: word.id,
            status: 'flagged',
            reason: `AI 검수 호출 실패: ${err.message || String(err)}`,
            context_sentences: contextSentences,
            original_data: buildOriginalDataSnapshot(word, originalDistractors),
            corrected_data: null,
          };
        }
      })
    );

    return NextResponse.json({ modelProvider: provider, results });
  } catch (error: any) {
    console.error('AI 검수 API 오류:', error);
    return NextResponse.json({ error: error.message || '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}

// PUT: 개별 단어의 검수 결과 결정 반영 (승인완료 / 승인재검수 / 반려완료 / 미완료 등)
export async function PUT(request: NextRequest) {
  try {
    const user = await getAppUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: '로그인이 필요합니다.' }, { status: 401 });
    }

    const isAdminUser = await isSuperAdmin({ userId: user.id, email: user.email ?? null });
    if (!isAdminUser) {
      return NextResponse.json({ error: '권한이 없습니다.' }, { status: 403 });
    }

    const { wordId, action, wordData, distractors } = await request.json();
    if (!wordId) {
      return NextResponse.json({ error: '단어 ID는 필수입니다.' }, { status: 400 });
    }

    const targetId = Number(wordId);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      return NextResponse.json({ error: '단어 ID는 양의 정수여야 합니다.' }, { status: 400 });
    }

    const existingWord = await getWordById(targetId);
    if (!existingWord) {
      return NextResponse.json({ error: '단어를 찾을 수 없습니다.' }, { status: 404 });
    }

    if (action === 'approve' || action === 'reapprove' || action === 'confirm') {
      let validatedWordData = null;
      if (wordData !== undefined || distractors !== undefined) {
        const existingDistractors = await listWordDistractors(targetId);
        const targetDistractorCount = Math.max(existingDistractors.length, MIN_DISTRACTOR_COUNT);
        const incoming = wordData && typeof wordData === 'object' ? wordData : {};

        const mergedWordInput = {
          ...incoming,
          reading: incoming.reading === undefined ? (existingWord.reading ?? null) : incoming.reading,
          romaji: incoming.romaji === undefined ? (existingWord.romaji ?? null) : incoming.romaji,
          jlpt_level: incoming.jlpt_level === undefined ? (existingWord.jlpt_level ?? null) : incoming.jlpt_level,
          kanji_info: incoming.kanji_info === undefined ? (existingWord.kanji_info ?? {}) : incoming.kanji_info,
          distractors,
        };

        validatedWordData = validateCorrectedWordData(mergedWordInput, {
          sourceWord: existingWord.word,
          expectedDistractorCount: targetDistractorCount,
          langCode: existingWord.lang_code,
        });
      }

      // 1. 단어 정보 업데이트
      if (validatedWordData) {
        await updateWord(targetId, {
          word: validatedWordData.word,
          reading: validatedWordData.reading,
          romaji: validatedWordData.romaji,
          jlptLevel: validatedWordData.jlpt_level,
          kanjiInfo: validatedWordData.kanji_info,
          pos: validatedWordData.pos,
          meaning_ko: validatedWordData.meaning_ko,
          meaning_en: validatedWordData.meaning_en,
          gender: validatedWordData.gender,
          declensions: validatedWordData.declensions,
          conjugations: validatedWordData.conjugations,
          difficulty: validatedWordData.difficulty,
          isVerified: action === 'reapprove' ? false : true,
        });
      } else {
        await updateWord(targetId, { isVerified: action === 'reapprove' ? false : true });
      }

      // 2. 오답(distractors) 리스트 업데이트 (교정안이 존재하거나 새로 덮어쓸 경우)
      if (validatedWordData) {
        await updateReviewedWordDistractors(targetId, validatedWordData.distractors);
      }
    } else if (action === 'reject') {
      // 반려완료: 기존 데이터 유지하고 검수 상태만 완료(true) 처리
      await updateWord(targetId, { isVerified: true });
    } else if (action === 'incomplete' || action === 'hold') {
      // 미완료: 데이터 변경 없이 검수 미완료(false) 유지
      await updateWord(targetId, { isVerified: false });
    } else {
      return NextResponse.json({ error: '올바르지 않은 검수 조치(action)입니다.' }, { status: 400 });
    }

    // 최신 상태 단어 조회하여 반환
    const updatedWord = await getWordById(targetId);

    return NextResponse.json({ success: true, word: updatedWord });
  } catch (error: any) {
    console.error('검수 결과 저장 API 오류:', error);
    return NextResponse.json({ error: error.message || '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}
