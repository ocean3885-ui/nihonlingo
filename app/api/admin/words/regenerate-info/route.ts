import { NextRequest, NextResponse } from 'next/server';
import { getAppUserFromRequest } from '@/lib/auth/app-user';
import { isSuperAdmin } from '@/lib/auth/super-admin';
import { generateWordInfoDeepseek } from '@/lib/generator';
import { getWordById, updateWord } from '@/lib/supabase/services/words';
import { normalizeJlptLevel, normalizeKanjiInfo } from '@/lib/words/auto-verify';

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

    const { wordId } = await request.json();
    if (!wordId) {
      return NextResponse.json({ error: '단어 ID가 필요합니다.' }, { status: 400 });
    }

    const existingWord = await getWordById(Number(wordId));
    if (!existingWord) {
      return NextResponse.json({ error: '단어를 찾을 수 없습니다.' }, { status: 404 });
    }

    const wordInfo = await generateWordInfoDeepseek(existingWord.word);
    if (wordInfo.error) {
      return NextResponse.json({ error: `단어 정보 생성 실패: ${wordInfo.error}` }, { status: 500 });
    }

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

    const updates = {
      word: wordInfo.word || existingWord.word,
      reading,
      romaji,
      jlptLevel,
      kanjiInfo,
      langCode: existingWord.lang_code,
      pos: Array.isArray(wordInfo.pos) ? wordInfo.pos : [],
      meaning_ko: wordInfo.meaning_ko as any || {},
      meaning_en: wordInfo.meaning_en as any || {},
      gender: existingWord.lang_code === 'ja' ? null : (wordInfo.gender ?? null),
      difficulty: Number.isInteger(wordInfo.difficulty) &&
        Number(wordInfo.difficulty) >= 1 &&
        Number(wordInfo.difficulty) <= 6
        ? Number(wordInfo.difficulty)
        : existingWord.difficulty || 1,
      declensions: existingWord.lang_code === 'ja' ? {} : (wordInfo.declensions as any || {}),
      conjugations: wordInfo.conjugations as any || {},
    };

    await updateWord(Number(wordId), updates);

    return NextResponse.json({
      success: true,
      ...existingWord,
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
    });
  } catch (error) {
    console.error('단어 정보 재생성 API 오류:', error);
    return NextResponse.json({
      error: error instanceof Error ? error.message : '서버 오류가 발생했습니다.'
    }, { status: 500 });
  }
}
