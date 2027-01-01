import type { SentenceWordExtractionResult } from '@/lib/generator';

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
  conjugations: Record<string, unknown> | null;
};

const VALID_JLPT_LEVELS = new Set<JlptLevel>(['N5', 'N4', 'N3', 'N2', 'N1']);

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

function normalizeJlptLevel(value: unknown): JlptLevel | null {
  if (typeof value !== 'string') return null;
  const upper = value.trim().toUpperCase() as JlptLevel;
  return VALID_JLPT_LEVELS.has(upper) ? upper : null;
}

export function toWordJsonEntry(wordInfo: Record<string, any> | null | undefined, fallbackLemma: string): WordJsonEntry {
  const rawDifficulty = Number(wordInfo?.difficulty);
  const difficulty =
    Number.isFinite(rawDifficulty) && rawDifficulty > 0
      ? Math.max(1, Math.min(6, Math.round(rawDifficulty)))
      : undefined;

  const entry: WordJsonEntry = {
    word: normalizeWordText(wordInfo?.word || fallbackLemma),
    reading: typeof wordInfo?.reading === 'string' && wordInfo.reading.trim()
      ? wordInfo.reading.trim()
      : null,
    romaji: typeof wordInfo?.romaji === 'string' && wordInfo.romaji.trim()
      ? wordInfo.romaji.trim()
      : null,
    jlpt_level: normalizeJlptLevel(wordInfo?.jlpt_level),
    kanji_info: isPlainObject(wordInfo?.kanji_info) ? wordInfo.kanji_info : {},
    pos: Array.isArray(wordInfo?.pos) ? wordInfo.pos : [],
    meaning_ko: isPlainObject(wordInfo?.meaning_ko) ? wordInfo.meaning_ko : {},
    meaning_en: isPlainObject(wordInfo?.meaning_en) ? wordInfo.meaning_en : {},
    conjugations: isPlainObject(wordInfo?.conjugations) ? wordInfo.conjugations : null,
  };

  if (difficulty !== undefined) {
    entry.difficulty = difficulty;
  }

  return entry;
}
