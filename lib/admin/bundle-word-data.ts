import type { SentenceWordExtractionResult } from '@/lib/generator';
import {
  deriveDifficultyFromJlpt,
  normalizeAutoVerifyConjugations,
  normalizeJlptLevel,
  normalizeKanjiInfo,
  normalizeMeaningRecord,
  normalizePosList,
} from '@/lib/words/auto-verify';

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type WordJsonEntry = {
  word: string;
  reading: string | null;
  romaji: string | null;
  jlpt_level: JlptLevel | null;
  kanji_info: Record<string, unknown>;
  pos: string[];
  meaning_ko: Record<string, unknown>;
  meaning_en: Record<string, unknown>;
  difficulty?: number;
  conjugations: Record<string, unknown>;
};

const JAPANESE_EXCLUDED_LEMMAS = new Set([
  'は', 'が', 'を', 'に', 'で', 'と', 'の', 'も', 'へ', 'や',
  'か', 'ね', 'よ', 'わ', 'さ', 'ぞ', 'ぜ',
  'から', 'まで', 'より', 'けど', 'けれど', 'ので', 'のに',
  'です', 'ます', 'だ', 'た', 'て', 'ない', 'ん', 'っ',
]);

const JAPANESE_COMMON_NAMES = new Set([
  'ケンジ', 'けんじ',
  'タロウ', 'たろう',
  'ハナコ', 'はなこ',
  'ユキ', 'ゆき',
  'ミキ', 'みき',
  'タケシ', 'たけし',
  'ケンタ', 'けんた',
  'アキラ', 'あきら',
  'ユウキ', 'ゆうき',
  'ヒロシ', 'ひろし',
]);

const SPANISH_EXCLUDED_LEMMAS = new Set([
  'yo', 'tú', 'tu', 'él', 'el', 'ella', 'ello', 'ellos', 'ellas',
  'usted', 'ustedes', 'nosotros', 'nosotras', 'vosotros', 'vosotras',
  'me', 'te', 'se', 'nos', 'os',
  'mi', 'mis', 'tus', 'su', 'sus',
  'nuestro', 'nuestra', 'nuestros', 'nuestras',
  'vuestro', 'vuestra', 'vuestros', 'vuestras',
]);

const SPANISH_COMMON_PERSON_NAMES = new Set([
  'ana', 'carlos', 'carmen', 'daniel', 'david', 'diego', 'elena',
  'francisco', 'javier', 'josé', 'jose', 'juan', 'laura', 'lucía',
  'lucia', 'luis', 'maría', 'maria', 'miguel', 'pablo', 'pedro',
  'sofia', 'sofía',
]);

export function normalizeWordKey(value: unknown): string {
  return String(value || '').trim().toLowerCase();
}

export function normalizeWordText(value: unknown): string {
  return String(value || '').trim();
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isJapaneseLanguage(langCode: string) {
  const normalized = langCode.trim().toLowerCase();
  return !normalized || normalized === 'ja' || normalized.startsWith('ja-');
}

function isCapitalizedSpanishNameCandidate(surface: string, sentence: string) {
  if (!surface || surface.length < 2) return false;

  const escaped = escapeRegExp(surface);
  const pattern = new RegExp(`(^|[^\\p{L}])${escaped}([^\\p{L}]|$)`, 'iu');
  const match = pattern.exec(sentence);
  if (!match) return false;

  const matchedText = match[0].replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
  const startsAtSentenceBeginning = match.index === 0 || !/[^\s¿¡"'([{]/.test(sentence.slice(0, match.index));
  if (startsAtSentenceBeginning && !SPANISH_COMMON_PERSON_NAMES.has(normalizeWordKey(matchedText))) {
    return false;
  }

  return /^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ]+$/.test(matchedText);
}

export function isValidWordCandidate(value: string, langCode: string = 'ja'): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (isJapaneseLanguage(langCode)) {
    const allowedPattern = /^[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF々ーヶヵA-Za-z0-9\-\s]+$/;
    const hasLexicalChar = /[\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF々ーヶヵA-Za-z]/.test(trimmed);
    return allowedPattern.test(trimmed) && hasLexicalChar;
  }

  // Legacy Spanish/Latin word or multi-word phrase validation
  return /^[a-záéíóúüñ]+(?:\s+[a-záéíóúüñ]+)*$/i.test(trimmed);
}

export function filterExcludedCandidates(
  result: SentenceWordExtractionResult,
  sentence: string,
  langCode: string = 'ja'
): SentenceWordExtractionResult {
  const isJa = isJapaneseLanguage(langCode);
  const excluded = new Set(result.excludedWords || []);

  const words = result.words.filter((word) => {
    const surfaceText = normalizeWordText(word.surface);
    const lemmaText = normalizeWordText(word.lemma);
    const surfaceKey = normalizeWordKey(surfaceText);
    const lemmaKey = normalizeWordKey(lemmaText);

    const shouldExclude = isJa
      ? !isValidWordCandidate(surfaceText, langCode) ||
        !isValidWordCandidate(lemmaText, langCode) ||
        JAPANESE_EXCLUDED_LEMMAS.has(surfaceText) ||
        JAPANESE_EXCLUDED_LEMMAS.has(lemmaText) ||
        JAPANESE_COMMON_NAMES.has(surfaceText) ||
        JAPANESE_COMMON_NAMES.has(lemmaText)
      : !isValidWordCandidate(surfaceText, langCode) ||
        !isValidWordCandidate(lemmaText, langCode) ||
        SPANISH_EXCLUDED_LEMMAS.has(surfaceKey) ||
        SPANISH_EXCLUDED_LEMMAS.has(lemmaKey) ||
        SPANISH_COMMON_PERSON_NAMES.has(surfaceKey) ||
        SPANISH_COMMON_PERSON_NAMES.has(lemmaKey) ||
        isCapitalizedSpanishNameCandidate(surfaceText, sentence);

    if (shouldExclude) {
      excluded.add(surfaceText || lemmaText);
      return false;
    }

    return true;
  });

  return {
    ...result,
    words,
    excludedWords: Array.from(excluded).filter(Boolean),
  };
}

export function toWordJsonEntry(wordInfo: Record<string, any> | null | undefined, fallbackLemma: string): WordJsonEntry {
  const jlptLevel = normalizeJlptLevel(wordInfo?.jlpt_level) as JlptLevel | null;
  const difficulty = deriveDifficultyFromJlpt(jlptLevel, wordInfo?.difficulty);
  const pos = Array.isArray(wordInfo?.pos)
    ? (() => {
        const normalized = normalizePosList(wordInfo.pos);
        if (normalized.length > 0) return normalized;
        return wordInfo.pos.map((item: unknown) => String(item || '').trim()).filter(Boolean);
      })()
    : [];

  const normalizedMeaningKo = normalizeMeaningRecord(wordInfo?.meaning_ko, pos);
  const normalizedMeaningEn = normalizeMeaningRecord(wordInfo?.meaning_en, pos);
  const meaning_ko = Object.keys(normalizedMeaningKo).length > 0
    ? normalizedMeaningKo
    : (isPlainObject(wordInfo?.meaning_ko) ? wordInfo.meaning_ko : {});
  const meaning_en = Object.keys(normalizedMeaningEn).length > 0
    ? normalizedMeaningEn
    : (isPlainObject(wordInfo?.meaning_en) ? wordInfo.meaning_en : {});

  let kanji_info: Record<string, unknown> = {};
  try {
    kanji_info = normalizeKanjiInfo(wordInfo?.kanji_info, 'kanji_info');
  } catch {
    kanji_info = {};
  }

  let conjugations: Record<string, unknown> = {};
  try {
    conjugations = normalizeAutoVerifyConjugations(wordInfo?.conjugations, 'conjugations', 'ja');
  } catch {
    conjugations = {};
  }

  const entry: WordJsonEntry = {
    word: normalizeWordText(wordInfo?.word || fallbackLemma),
    reading: typeof wordInfo?.reading === 'string' && wordInfo.reading.trim()
      ? wordInfo.reading.trim()
      : null,
    romaji: typeof wordInfo?.romaji === 'string' && wordInfo.romaji.trim()
      ? wordInfo.romaji.trim().toLowerCase()
      : null,
    jlpt_level: jlptLevel,
    kanji_info,
    pos,
    meaning_ko,
    meaning_en,
    conjugations,
  };

  if (difficulty !== undefined) {
    entry.difficulty = difficulty;
  }

  return entry;
}
