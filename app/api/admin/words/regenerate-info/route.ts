import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import {
  generateWordInfoDeepseek,
  getDefaultWordGenerationProvider,
  normalizeWordGenerationProvider,
} from '@/lib/generator';
import { getWordById, getWordWithSentences, updateWord } from '@/lib/supabase/services/words';
import {
  normalizeAutoVerifyConjugations,
  normalizeJlptLevel,
  normalizeKanjiInfo,
  normalizeMeaningRecord,
  normalizePosList,
} from '@/lib/words/auto-verify';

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

    const { wordId, modelProvider } = await request.json();
    if (!wordId) {
      return NextResponse.json({ error: '단어 ID가 필요합니다.' }, { status: 400 });
    }

    const targetId = Number(wordId);
    const existingWord = await getWordWithSentences(targetId);
    if (!existingWord) {
      return NextResponse.json({ error: '단어를 찾을 수 없습니다.' }, { status: 404 });
    }

    const sentenceRows = Array.isArray(existingWord.sentences)
      ? existingWord.sentences.filter(
          (row: any) => typeof row?.sentence === 'string' && row.sentence.trim().length > 0
        )
      : [];
    const uniqueSentences = Array.from(
      new Set<string>(sentenceRows.map((row: any) => row.sentence.trim()))
    ).slice(0, 3);
    const firstSentenceRow = sentenceRows[0] ?? null;

    const context = {
      ...(uniqueSentences.length > 0
        ? {
            sentence: uniqueSentences[0],
            sentences: uniqueSentences,
            ...(typeof firstSentenceRow?.used_as === 'string' && firstSentenceRow.used_as.trim()
              ? { surface: firstSentenceRow.used_as.trim() }
              : {}),
          }
        : {}),
      ...(Array.isArray(existingWord.pos) && existingWord.pos.length > 0
        ? { expectedPos: existingWord.pos }
        : {}),
    };

    const provider = normalizeWordGenerationProvider(
      modelProvider ?? getDefaultWordGenerationProvider()
    );

    const wordInfo = await generateWordInfoDeepseek(existingWord.word, context, provider);
    if (wordInfo.error) {
      return NextResponse.json({ error: `단어 정보 생성 실패: ${wordInfo.error}` }, { status: 500 });
    }

    const normalizedPos = normalizePosList(wordInfo.pos);
    const pos = normalizedPos.length > 0
      ? normalizedPos
      : Array.isArray(existingWord.pos)
        ? existingWord.pos
        : [];

    const normalizedMeaningKo = normalizeMeaningRecord(wordInfo.meaning_ko, pos);
    const normalizedMeaningEn = normalizeMeaningRecord(wordInfo.meaning_en, pos);
    const meaning_ko = Object.keys(normalizedMeaningKo).length > 0
      ? normalizedMeaningKo
      : existingWord.meaning_ko || {};
    const meaning_en = Object.keys(normalizedMeaningEn).length > 0
      ? normalizedMeaningEn
      : existingWord.meaning_en || {};

    const reading = typeof wordInfo.reading === 'string' && wordInfo.reading.trim()
      ? wordInfo.reading.trim()
      : existingWord.reading ?? null;
    const romaji = typeof wordInfo.romaji === 'string' && wordInfo.romaji.trim()
      ? wordInfo.romaji.trim().toLowerCase()
      : existingWord.romaji ?? null;
    const jlptLevel = normalizeJlptLevel(wordInfo.jlpt_level) ?? existingWord.jlpt_level ?? null;
    const kanjiInfo = wordInfo.kanji_info !== undefined
      ? normalizeKanjiInfo(wordInfo.kanji_info, 'kanji_info')
      : existingWord.kanji_info ?? {};
    const conjugations = normalizeAutoVerifyConjugations(
      wordInfo.conjugations,
      'conjugations',
      existingWord.lang_code
    );

    const updates = {
      word: existingWord.word,
      reading,
      romaji,
      jlptLevel,
      kanjiInfo,
      langCode: existingWord.lang_code,
      pos,
      meaning_ko,
      meaning_en,
      gender: existingWord.lang_code === 'ja' ? null : (wordInfo.gender ?? null),
      difficulty: Number.isInteger(wordInfo.difficulty) &&
        Number(wordInfo.difficulty) >= 1 &&
        Number(wordInfo.difficulty) <= 6
        ? Number(wordInfo.difficulty)
        : existingWord.difficulty || 1,
      declensions: existingWord.lang_code === 'ja' ? {} : (wordInfo.declensions as any || {}),
      conjugations,
      isVerified: false,
    };

    await updateWord(targetId, updates);
    const refreshedWord = await getWordById(targetId);

    return NextResponse.json({
      success: true,
      modelProvider: provider,
      ...(refreshedWord ?? existingWord),
      word: updates.word,
      reading: updates.reading,
      romaji: updates.romaji,
      jlpt_level: updates.jlptLevel,
      kanji_info: updates.kanjiInfo,
      lang_code: updates.langCode,
      pos: updates.pos,
      meaning_ko: updates.meaning_ko,
      meaning_en: updates.meaning_en,
      gender: updates.gender,
      difficulty: updates.difficulty,
      declensions: updates.declensions,
      conjugations: updates.conjugations,
      is_verified: false,
    });
  } catch (error) {
    console.error('단어 정보 재생성 API 오류:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.'
    }, { status: 500 });
  }
}
