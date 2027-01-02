import {
  ALLOWED_POS_CODES,
  POS_ALIAS_MAP,
  PROMPT_POS_LIST,
  normalizePosCode,
  normalizePosList,
} from '@/lib/words/pos';

export const MAX_VERIFY_BATCH_SIZE = 10;
export const MIN_DISTRACTOR_COUNT = 8;

const VERIFY_STATUSES = new Set(['valid', 'corrected', 'flagged']);

export const ALLOWED_POS = ALLOWED_POS_CODES;
export const POS_ALIASES = POS_ALIAS_MAP;
export { normalizePosList };

const ALLOWED_GENDERS = new Set(['m', 'f', 'mf']);
export const ALLOWED_JLPT_LEVELS = new Set(['N5', 'N4', 'N3', 'N2', 'N1']);

export const JAPANESE_CONJUGATION_KEYS = [
  'group',
  'dictionary',
  'polite',
  'te',
  'past',
  'negative',
  'past_negative',
  'potential',
  'volitional',
  'passive',
  'causative',
] as const;

export type JsonRecord = Record<string, unknown>;

export interface KanjiInfoEntry {
  meaning_ko: string;
  meaning_en: string;
  onyomi: string;
  kunyomi: string;
}

export type KanjiInfoMap = Record<string, KanjiInfoEntry>;

export interface VerifiedDistractor {
  id?: string | number;
  word: string;
  meaning_ko: string;
  meaning_en: string;
}

export interface ContextSentence {
  sentence: string;
  translation?: string | null;
  used_as?: string | null;
}

export interface VerifiedWordData {
  word: string;
  reading: string | null;
  romaji: string | null;
  jlpt_level: string | null;
  kanji_info: KanjiInfoMap;
  pos: string[];
  meaning_ko: Record<string, string[]>;
  meaning_en: Record<string, string[]>;
  gender: string | null;
  difficulty: number;
  conjugations: JsonRecord;
  declensions: Record<string, string>;
  distractors: VerifiedDistractor[];
}

export interface VerifiedAiResult {
  status: 'valid' | 'corrected' | 'flagged';
  reason: string;
  corrected_data: VerifiedWordData | null;
  distractors?: VerifiedDistractor[] | null;
}

export type AutoVerifyReviewCategory =
  | 'valid'
  | 'distractors_only'
  | 'word_corrected'
  | 'flagged';

export interface ComparableDistractorData {
  id?: string | number;
  word: string;
  meaning_ko: string | null;
  meaning_en: string | null;
}

export interface ComparableWordData {
  lang_code?: string;
  word: string;
  reading?: string | null;
  romaji?: string | null;
  jlpt_level?: string | null;
  kanji_info?: unknown;
  pos: string[];
  meaning_ko: unknown;
  meaning_en: unknown;
  gender: string | null;
  declensions?: unknown;
  conjugations?: unknown;
  difficulty: number;
  distractors: ComparableDistractorData[];
}

export interface WordBodyFieldChanges {
  word: boolean;
  reading: boolean;
  romaji: boolean;
  jlpt_level: boolean;
  kanji_info: boolean;
  pos: boolean;
  gender: boolean;
  difficulty: boolean;
  meaning_ko: boolean;
  meaning_en: boolean;
  declensions: boolean;
  conjugations: boolean;
}

export function normalizeOptionalText(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function normalizeMeaningMap(meaning: unknown): Record<string, string[]> {
  if (!meaning) return {};

  if (typeof meaning === 'string') {
    try {
      return normalizeMeaningMap(JSON.parse(meaning));
    } catch {
      const trimmed = meaning.trim();
      return trimmed ? { meaning: [trimmed] } : {};
    }
  }

  if (typeof meaning !== 'object' || Array.isArray(meaning)) return {};

  return Object.fromEntries(
    Object.entries(meaning as Record<string, unknown>).map(([pos, value]) => {
      const meanings = Array.isArray(value) ? value : [value];
      return [
        pos,
        meanings
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim()),
      ];
    })
  );
}

export function getMeaningSignature(meaning: unknown): string {
  const normalized = normalizeMeaningMap(meaning);
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(normalized)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([pos, meanings]) => [pos, meanings])
    )
  );
}

export function normalizeGrammarValue(value: unknown): unknown {
  if (value === null || value === undefined) return {};
  if (Array.isArray(value)) return value.map(normalizeGrammarValue);
  if (typeof value !== 'object') return value;

  const entries: Array<[string, unknown]> = [];
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (item === null || item === undefined) continue;
    if (typeof item === 'string' && item.trim() === '') continue;

    if (typeof item === 'object' && !Array.isArray(item)) {
      const normalizedChild = normalizeGrammarValue(item);
      if (
        normalizedChild &&
        typeof normalizedChild === 'object' &&
        !Array.isArray(normalizedChild) &&
        Object.keys(normalizedChild as Record<string, unknown>).length === 0
      ) {
        continue;
      }
      entries.push([key, normalizedChild]);
      continue;
    }

    entries.push([key, normalizeGrammarValue(item)]);
  }

  entries.sort(([left], [right]) => left.localeCompare(right));
  return Object.fromEntries(entries);
}

export function isGrammarChanged(original: unknown, corrected: unknown): boolean {
  return JSON.stringify(normalizeGrammarValue(original)) !== JSON.stringify(normalizeGrammarValue(corrected));
}

export function getWordBodyFieldChanges(
  original: ComparableWordData,
  corrected: ComparableWordData
): WordBodyFieldChanges {
  const originalPos = Array.isArray(original.pos) ? original.pos.map((item) => item.trim()).join(', ') : '';
  const correctedPos = Array.isArray(corrected.pos) ? corrected.pos.map((item) => item.trim()).join(', ') : '';

  return {
    word: normalizeOptionalText(original.word) !== normalizeOptionalText(corrected.word),
    reading: normalizeOptionalText(original.reading) !== normalizeOptionalText(corrected.reading),
    romaji:
      normalizeOptionalText(original.romaji).toLowerCase() !==
      normalizeOptionalText(corrected.romaji).toLowerCase(),
    jlpt_level:
      normalizeOptionalText(original.jlpt_level).toUpperCase() !==
      normalizeOptionalText(corrected.jlpt_level).toUpperCase(),
    kanji_info: isGrammarChanged(original.kanji_info, corrected.kanji_info),
    pos: originalPos !== correctedPos,
    gender: normalizeOptionalText(original.gender) !== normalizeOptionalText(corrected.gender),
    difficulty: (original.difficulty || 1) !== (corrected.difficulty || original.difficulty || 1),
    meaning_ko: getMeaningSignature(original.meaning_ko) !== getMeaningSignature(corrected.meaning_ko),
    meaning_en: getMeaningSignature(original.meaning_en) !== getMeaningSignature(corrected.meaning_en),
    declensions: isGrammarChanged(original.declensions, corrected.declensions),
    conjugations: isGrammarChanged(original.conjugations, corrected.conjugations),
  };
}

export function hasWordBodyChanges(
  original: ComparableWordData,
  corrected: ComparableWordData
): boolean {
  return Object.values(getWordBodyFieldChanges(original, corrected)).some(Boolean);
}

export function hasDistractorChanges(
  originalDistractors: ComparableDistractorData[],
  correctedDistractors: ComparableDistractorData[]
): boolean {
  if (originalDistractors.length !== correctedDistractors.length) {
    return true;
  }

  for (let index = 0; index < correctedDistractors.length; index += 1) {
    const original = originalDistractors[index];
    const corrected = correctedDistractors[index];
    if (!original) return true;
    if (
      normalizeOptionalText(original.word) !== normalizeOptionalText(corrected.word) ||
      normalizeOptionalText(original.meaning_ko) !== normalizeOptionalText(corrected.meaning_ko) ||
      normalizeOptionalText(original.meaning_en) !== normalizeOptionalText(corrected.meaning_en)
    ) {
      return true;
    }
  }

  return false;
}

export function classifyAutoVerifyResult(result: {
  status: 'valid' | 'corrected' | 'flagged';
  original_data: ComparableWordData;
  corrected_data: ComparableWordData | null;
}): AutoVerifyReviewCategory {
  if (result.status === 'flagged') {
    return 'flagged';
  }
  if (result.status === 'valid' || !result.corrected_data) {
    return 'valid';
  }
  if (hasWordBodyChanges(result.original_data, result.corrected_data)) {
    return 'word_corrected';
  }
  if (
    hasDistractorChanges(
      result.original_data.distractors || [],
      result.corrected_data.distractors || []
    )
  ) {
    return 'distractors_only';
  }
  return 'valid';
}

export function isAutoVerifySafeCategory(category: AutoVerifyReviewCategory): boolean {
  return category === 'valid' || category === 'distractors_only';
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireNonEmptyString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${path}는 비어 있지 않은 문자열이어야 합니다.`);
  }
  return value.trim();
}

function normalizePos(value: unknown, path: string): string {
  const rawValue = requireNonEmptyString(value, path).toLowerCase();
  const normalized = POS_ALIASES[rawValue];
  if (!normalized || !ALLOWED_POS.has(normalized)) {
    throw new Error(`${path}의 품사 "${rawValue}"는 허용되지 않습니다.`);
  }
  return normalized;
}

function normalizeGender(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string') {
    throw new Error('corrected_data.gender는 "m", "f", "mf" 또는 null이어야 합니다.');
  }

  const rawValue = value.toLowerCase().trim();
  if (!rawValue || rawValue === 'null' || rawValue === 'none' || rawValue === 'n/a' || rawValue === 'na') {
    return null;
  }

  const aliases: Record<string, string> = {
    m: 'm',
    male: 'm',
    masculine: 'm',
    masculino: 'm',
    masc: 'm',
    f: 'f',
    female: 'f',
    feminine: 'f',
    femenino: 'f',
    fem: 'f',
    mf: 'mf',
    'm/f': 'mf',
    'm-f': 'mf',
    'm, f': 'mf',
    'm,f': 'mf',
    'masculine/feminine': 'mf',
    'masculine and feminine': 'mf',
    'masculino/femenino': 'mf',
  };
  const normalized = aliases[rawValue];
  if (!normalized || !ALLOWED_GENDERS.has(normalized)) {
    throw new Error('corrected_data.gender는 "m", "f", "mf" 또는 null이어야 합니다.');
  }

  return normalized;
}

function validateMeaningMap(value: unknown, path: string, pos: string[]): Record<string, string[]> {
  if (!isRecord(value)) {
    throw new Error(`${path}는 품사별 뜻 배열 객체여야 합니다.`);
  }

  const entries = Object.entries(value);
  if (entries.length === 0) {
    throw new Error(`${path}에는 하나 이상의 뜻이 필요합니다.`);
  }

  const result: Record<string, string[]> = {};
  for (const [key, meanings] of entries) {
    const normalizedKey = normalizePos(key, `${path}의 키`);

    const meaningList = typeof meanings === 'string' ? [meanings] : meanings;
    if (!Array.isArray(meaningList) || meaningList.length === 0) {
      throw new Error(`${path}.${key}는 비어 있지 않은 문자열 또는 문자열 배열이어야 합니다.`);
    }

    const normalizedMeanings = meaningList.map((meaning, index) =>
      requireNonEmptyString(meaning, `${path}.${key}[${index}]`)
    );
    result[normalizedKey] = Array.from(new Set([
      ...(result[normalizedKey] || []),
      ...normalizedMeanings,
    ]));
  }

  for (const posValue of pos) {
    if (!result[posValue]) {
      throw new Error(`${path}에 pos 항목 "${posValue}"의 뜻이 없습니다.`);
    }
  }

  return result;
}

function validateOptionalStringRecord(value: unknown, path: string): Record<string, string> {
  if (value === null || value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw new Error(`${path}는 객체여야 합니다.`);
  }

  const result: Record<string, string> = {};
  for (const [key, item] of Object.entries(value)) {
    if (item === null || item === undefined || (typeof item === 'string' && item.trim() === '')) {
      continue;
    }
    result[key] = requireNonEmptyString(item, `${path}.${key}`);
  }
  return result;
}

export function normalizeKanjiInfo(value: unknown, path = 'corrected_data.kanji_info'): KanjiInfoMap {
  if (value === null || value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw new Error(`${path}는 한자별 메타데이터 객체여야 합니다.`);
  }

  const result: KanjiInfoMap = {};
  for (const [rawKanji, rawEntry] of Object.entries(value)) {
    const kanji = rawKanji.trim();
    if (!kanji || !isRecord(rawEntry)) continue;

    const meaning_ko = typeof rawEntry.meaning_ko === 'string' ? rawEntry.meaning_ko.trim() : '';
    const meaning_en = typeof rawEntry.meaning_en === 'string' ? rawEntry.meaning_en.trim() : '';
    const onyomi = typeof rawEntry.onyomi === 'string' ? rawEntry.onyomi.trim() : '';
    const kunyomi = typeof rawEntry.kunyomi === 'string' ? rawEntry.kunyomi.trim() : '';

    if (!meaning_ko && !meaning_en && !onyomi && !kunyomi) continue;
    result[kanji] = { meaning_ko, meaning_en, onyomi, kunyomi };
  }

  return result;
}

export function normalizeAutoVerifyConjugations(
  value: unknown,
  path: string,
  langCode?: string
): JsonRecord {
  if (value === null || value === undefined) {
    return {};
  }
  if (!isRecord(value)) {
    throw new Error(`${path}는 객체여야 합니다.`);
  }

  const hasJapaneseShape = JAPANESE_CONJUGATION_KEYS.some(
    (key) => typeof value[key] === 'string'
  );

  if (langCode === 'ja' || hasJapaneseShape) {
    const normalized: Record<string, string> = {};
    for (const key of JAPANESE_CONJUGATION_KEYS) {
      const rawValue = value[key];
      if (typeof rawValue !== 'string') continue;
      const trimmed = rawValue.trim();
      if (!trimmed) continue;
      normalized[key] = key === 'group' ? trimmed.toLowerCase() : trimmed;
    }
    return normalized;
  }

  return value;
}

export function normalizeJlptLevel(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return normalized && ALLOWED_JLPT_LEVELS.has(normalized) ? normalized : null;
}

export const JLPT_TO_DIFFICULTY: Readonly<Record<string, number>> = {
  N5: 2,
  N4: 3,
  N3: 4,
  N2: 5,
  N1: 6,
};

export function deriveDifficultyFromJlpt(
  jlptLevel: string | null | undefined,
  explicitDifficulty?: unknown,
): number | undefined {
  const num = Number(explicitDifficulty);
  if (Number.isInteger(num) && num >= 1 && num <= 6) {
    return num;
  }

  const normalizedJlpt = normalizeJlptLevel(jlptLevel);
  if (normalizedJlpt && JLPT_TO_DIFFICULTY[normalizedJlpt]) {
    return JLPT_TO_DIFFICULTY[normalizedJlpt];
  }

  return undefined;
}

export function normalizeMeaningRecord(
  value: unknown,
  fallbackPos: string[] = []
): Record<string, string[]> {
  if (!isRecord(value)) return {};

  const result: Record<string, string[]> = {};
  const allowedFallbackSet = new Set(normalizePosList(fallbackPos));

  for (const [rawKey, rawMeanings] of Object.entries(value)) {
    const normalizedKey = normalizePosCode(rawKey);
    const targetKey = normalizedKey
      ? normalizedKey
      : allowedFallbackSet.size === 1
        ? Array.from(allowedFallbackSet)[0]
        : null;

    if (!targetKey) continue;

    const rawList = Array.isArray(rawMeanings)
      ? rawMeanings
      : typeof rawMeanings === 'string'
        ? rawMeanings.split(',')
        : [];

    const cleaned = rawList
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);

    if (cleaned.length === 0) continue;
    result[targetKey] = Array.from(new Set([...(result[targetKey] || []), ...cleaned]));
  }

  return result;
}

export function validateDistractorsArray(
  value: unknown,
  options: {
    sourceWord?: string;
    correctedWord?: string;
    expectedDistractorCount?: number;
    path?: string;
  } = {}
): VerifiedDistractor[] {
  const path = options.path || 'corrected_data.distractors';
  if (!Array.isArray(value)) {
    throw new Error(`${path}는 최소 ${MIN_DISTRACTOR_COUNT}개 이상의 배열이어야 합니다.`);
  }

  const forbiddenWords = new Set(
    [options.sourceWord, options.correctedWord]
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().toLocaleLowerCase())
  );
  const seenDistractors = new Set<string>();
  const distractors: VerifiedDistractor[] = [];
  value.forEach((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`${path}[${index}]는 객체여야 합니다.`);
    }
    if (
      item.id !== undefined &&
      typeof item.id !== 'string' &&
      typeof item.id !== 'number'
    ) {
      throw new Error(`${path}[${index}].id 형식이 올바르지 않습니다.`);
    }

    const distractorWord = requireNonEmptyString(item.word, `${path}[${index}].word`);
    const meaningKo = requireNonEmptyString(item.meaning_ko, `${path}[${index}].meaning_ko`);
    const meaningEn = requireNonEmptyString(item.meaning_en, `${path}[${index}].meaning_en`);
    const normalizedWord = distractorWord.toLocaleLowerCase();
    if (forbiddenWords.has(normalizedWord)) {
      throw new Error(`${path}[${index}]가 원본 또는 교정 단어와 같습니다.`);
    }
    if (seenDistractors.has(normalizedWord)) {
      return;
    }
    seenDistractors.add(normalizedWord);

    distractors.push({
      ...(item.id !== undefined ? { id: item.id } : {}),
      word: distractorWord,
      meaning_ko: meaningKo,
      meaning_en: meaningEn,
    });
  });

  if (distractors.length < MIN_DISTRACTOR_COUNT) {
    throw new Error(`중복 제거 후 ${path}는 최소 ${MIN_DISTRACTOR_COUNT}개 이상이어야 합니다. (현재 ${distractors.length}개)`);
  }
  if (
    options.expectedDistractorCount !== undefined &&
    distractors.length !== options.expectedDistractorCount
  ) {
    throw new Error(`중복 제거 후 ${path}는 최종 오답 ${options.expectedDistractorCount}개 전체를 반환해야 합니다. (현재 ${distractors.length}개)`);
  }

  return distractors;
}

export function validateCorrectedWordData(
  value: unknown,
  options: {
    sourceWord?: string;
    expectedDistractorCount?: number;
    langCode?: string;
  } = {}
): VerifiedWordData {
  if (!isRecord(value)) {
    throw new Error('corrected_data는 객체여야 합니다.');
  }

  const { sourceWord, expectedDistractorCount, langCode } = options;
  const word = requireNonEmptyString(value.word, 'corrected_data.word');
  if (!Array.isArray(value.pos) || value.pos.length === 0) {
    throw new Error('corrected_data.pos는 하나 이상의 품사를 가진 배열이어야 합니다.');
  }
  const pos = value.pos.map((item, index) => normalizePos(item, `corrected_data.pos[${index}]`));
  if (new Set(pos).size !== pos.length) {
    throw new Error('corrected_data.pos에 중복 품사가 있습니다.');
  }

  const isJapanese = langCode === 'ja';
  const gender = isJapanese ? null : normalizeGender(value.gender);
  const declensions = isJapanese
    ? {}
    : validateOptionalStringRecord(value.declensions, 'corrected_data.declensions');
  const jlpt_level = normalizeJlptLevel(value.jlpt_level);
  const reading = typeof value.reading === 'string' && value.reading.trim()
    ? value.reading.trim()
    : null;
  const romaji = typeof value.romaji === 'string' && value.romaji.trim()
    ? value.romaji.trim().toLowerCase()
    : null;
  const kanji_info = normalizeKanjiInfo(value.kanji_info, 'corrected_data.kanji_info');

  if (!Number.isInteger(value.difficulty) || Number(value.difficulty) < 1 || Number(value.difficulty) > 6) {
    throw new Error('corrected_data.difficulty는 1~6 사이의 정수(JLPT 6단계)여야 합니다.');
  }

  const meaning_ko = validateMeaningMap(value.meaning_ko, 'corrected_data.meaning_ko', pos);
  const meaning_en = validateMeaningMap(value.meaning_en, 'corrected_data.meaning_en', pos);
  const distractors = validateDistractorsArray(value.distractors, {
    sourceWord,
    correctedWord: word,
    expectedDistractorCount,
    path: 'corrected_data.distractors',
  });

  return {
    word,
    reading,
    romaji,
    jlpt_level,
    kanji_info,
    pos,
    meaning_ko,
    meaning_en,
    gender,
    difficulty: Number(value.difficulty),
    conjugations: normalizeAutoVerifyConjugations(
      value.conjugations,
      'corrected_data.conjugations',
      langCode
    ),
    declensions,
    distractors,
  };
}

export function validateAutoVerifyAiResult(
  value: unknown,
  options: {
    sourceWord: string;
    expectedDistractorCount: number;
    requiresCorrectedData: boolean;
    langCode?: string;
    originalWordData?: ComparableWordData;
  }
): VerifiedAiResult {
  if (!isRecord(value) || typeof value.status !== 'string' || !VERIFY_STATUSES.has(value.status)) {
    throw new Error('status는 "valid", "corrected", "flagged" 중 하나여야 합니다.');
  }

  const status = value.status as VerifiedAiResult['status'];
  const reason = requireNonEmptyString(value.reason, 'reason');

  if (
    value.distractors !== undefined &&
    value.distractors !== null &&
    !Array.isArray(value.distractors)
  ) {
    throw new Error('distractors는 배열 또는 null이어야 합니다.');
  }

  if (
    value.corrected_data !== undefined &&
    value.corrected_data !== null &&
    !isRecord(value.corrected_data)
  ) {
    throw new Error('corrected_data는 객체 또는 null이어야 합니다.');
  }

  const rawTopLevelDistractors = Array.isArray(value.distractors) ? value.distractors : null;
  const rawCorrectedObj = isRecord(value.corrected_data) ? value.corrected_data : null;
  const rawNestedDistractors =
    rawCorrectedObj && Array.isArray(rawCorrectedObj.distractors)
      ? rawCorrectedObj.distractors
      : null;

  // Case A: 본체 교정안(corrected_data)이 반환된 경우 (최상위/중첩 distractors 모두 호환)
  if (rawCorrectedObj !== null) {
    const effectiveDistractors =
      rawTopLevelDistractors ??
      rawNestedDistractors ??
      (!options.requiresCorrectedData && options.originalWordData?.distractors
        ? options.originalWordData.distractors
        : null);

    const validated = validateCorrectedWordData(
      { ...rawCorrectedObj, distractors: effectiveDistractors },
      {
        sourceWord: options.sourceWord,
        expectedDistractorCount: options.expectedDistractorCount,
        langCode: options.langCode,
      }
    );

    return {
      status: 'corrected',
      reason,
      corrected_data: validated,
      distractors: validated.distractors,
    };
  }

  // Case B: 경량 응답 — 본체 정상(corrected_data: null) + 최상위 distractors만 반환된 경우
  if (rawTopLevelDistractors !== null) {
    const validatedDistractors = validateDistractorsArray(rawTopLevelDistractors, {
      sourceWord: options.sourceWord,
      expectedDistractorCount: options.expectedDistractorCount,
      path: 'distractors',
    });

    if (options.originalWordData) {
      const orig = options.originalWordData;
      const hydrated: VerifiedWordData = {
        word: orig.word,
        reading: orig.reading ?? null,
        romaji: orig.romaji ?? null,
        jlpt_level: orig.jlpt_level ?? null,
        kanji_info: isRecord(orig.kanji_info) ? (orig.kanji_info as KanjiInfoMap) : {},
        pos: Array.isArray(orig.pos) ? orig.pos : [],
        meaning_ko: normalizeMeaningMap(orig.meaning_ko),
        meaning_en: normalizeMeaningMap(orig.meaning_en),
        gender: orig.gender ?? null,
        difficulty: Number(orig.difficulty) || 1,
        conjugations: isRecord(orig.conjugations) ? orig.conjugations : {},
        declensions: isRecord(orig.declensions)
          ? (orig.declensions as Record<string, string>)
          : {},
        distractors: validatedDistractors,
      };

      return {
        status: 'corrected',
        reason,
        corrected_data: hydrated,
        distractors: validatedDistractors,
      };
    }

    return {
      status: 'corrected',
      reason,
      corrected_data: null,
      distractors: validatedDistractors,
    };
  }

  // Case C: corrected_data와 distractors 모두 null/undefined
  if (status === 'corrected' || options.requiresCorrectedData) {
    throw new Error('오답 생성 또는 교정이 필요한 경우 corrected_data 또는 distractors가 필요합니다.');
  }

  return {
    status,
    reason,
    corrected_data: null,
    distractors: null,
  };
}

export const AUTO_VERIFY_PROMPT_DRAFT_TYPE = 'word_auto_verify_prompt';

export const AUTO_VERIFY_PROMPT_PLACEHOLDERS = [
  { token: '{{MIN_DISTRACTOR_COUNT}}', description: '최소 오답 개수' },
  { token: '{{WORD_DATA_JSON}}', description: '단어·연결 예문·기존 오답 JSON' },
  { token: '{{POS_LIST}}', description: '허용 품사 목록' },
  { token: '{{ORIGINAL_DISTRACTOR_COUNT}}', description: '기존 오답 개수' },
  { token: '{{TARGET_DISTRACTOR_COUNT}}', description: '최종 목표 오답 개수' },
  { token: '{{DISTRACTOR_COUNT_RULE}}', description: '부족 시 생성 / 충분 시 검수 규칙' },
] as const;

export const DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE = `당신은 일본어 사전 편집자 및 어학 퀴즈 검수 전문가입니다.
제시된 단어 본체 정보, 연결 예문 문맥, 그리고 혼동 어휘(오답) 데이터를 퀴즈 적합성 기준에 맞춰 검수 및 교정하십시오.
기존 오답이 {{MIN_DISTRACTOR_COUNT}}개 미만이면 부족한 수만큼 새 오답을 생성하여 총 {{MIN_DISTRACTOR_COUNT}}개 이상을 보장하십시오.

[단어 및 오답 데이터]
{{WORD_DATA_JSON}}

[검수 및 교정 지침]
1. 단어 본체 검수:
   - context_sentences가 주어지면 동형이의어(예: 開く あく/ひらく, 辛い からい/つらい, 行く/行う 등)는 반드시 문맥에 맞는 reading·romaji·뜻으로 검수/교정하십시오.
   - 한자/가나 표기 오류가 있는지 확인하고, 필요시 사전 기본형으로 수정하십시오.
   - reading은 한자·괄호·부가 설명 없는 순수 히라가나 또는 가타카나 읽기로 작성하십시오.
   - romaji는 소문자 헵번식 로마자 표기로 작성하십시오(예: taberu, koohii, kaigi).
   - jlpt_level은 "N5", "N4", "N3", "N2", "N1" 중 하나(해당 없으면 null)로 작성하십시오.
   - difficulty는 jlpt_level과 반드시 일치시키십시오(jlpt_level이 null이면 1: 입문, N5=2, N4=3, N3=4, N2=5, N1=6).
   - 품사(pos)는 반드시 {{POS_LIST}} 중 하나를 사용하고, 뜻(meaning_ko, meaning_en)의 품사 키도 동일한 축약형으로 맞추십시오.
   - 조사는 "particle", 조동사는 "auxiliary", 관용 표현/인사구는 "expr", 수사는 "num"을 사용하십시오.
   - meaning_ko와 meaning_en은 품사별 핵심 뜻 1~3개를 배열로 간결하게 작성하고, 원어(일본어) 및 불필요한 괄호 설명은 제거하십시오.
   - 동사의 경우 conjugations에 { group, dictionary, polite, te, past, negative, past_negative, potential, volitional, passive, causative } 키를 사용하고, 형용사의 경우 { group, dictionary, polite, te, past, negative, past_negative } 키만 사용하며, 그 외 품사는 빈 객체 {}로 반환하십시오. (group: "godan" | "ichidan" | "irregular" | "i-adj" | "na-adj")
   - kanji_info는 단어에 한자가 포함된 경우 각 한자 1자씩 { "meaning_ko": "한국어 훈/뜻", "meaning_en": "English kanji meaning", "onyomi": "음독(가타카나)", "kunyomi": "훈독(히라가나)" }로 작성하고, 가나/외래어만 있으면 빈 객체 {}로 반환하십시오.
   - 단어 본체에 오류가 전혀 없으면 corrected_data는 반드시 null로 반환하십시오 (수정 없는 본체를 다시 복사하지 마십시오).
   - 단어 본체에 수정 사항이 있을 때만 corrected_data 객체를 채우며, corrected_data 안에는 distractors 필드를 넣지 마십시오.
2. 오답(distractors) 검수 (퀴즈 유효성):
   - 오답 목록은 반드시 최상위 distractors 필드로 반환하십시오.
   - {{DISTRACTOR_COUNT_RULE}}
   - 입력된 기존 오답 {{ORIGINAL_DISTRACTOR_COUNT}}개 전체를 빠짐없이 검수하고, 오답을 반환할 때는 중복 없이 정확히 {{TARGET_DISTRACTOR_COUNT}}개여야 합니다.
   - 오답이 원본 단어의 활용형(예: 食べる의 食べます/食べて/食べた 등)이라면 반드시 교체하십시오.
   - 오답의 meaning_ko/meaning_en이 원본 뜻과 겹치면 교체하십시오.
   - 오답 단어는 실제 일본어 단어여야 하며 사전 기본형으로 제시하십시오.
   - 오답이 비어 있거나 중복되거나 원본 단어와 똑같지 않게 하십시오.
   - 오류가 발견된 오답은 적절한 일본어 오답으로 대체하여 최종 오답 개수를 {{TARGET_DISTRACTOR_COUNT}}개로 맞추십시오.
3. 최종 판정 (status):
   - 단어 본체에 오류가 전혀 없으면(오답만 새로 생성/보완한 경우 포함) status를 "valid", corrected_data를 null로 하십시오.
   - 단어 본체에 하나라도 수정 사항(읽기/로마자/JLPT/한자정보/난이도/품사/뜻/활용형 등)이 있으면 status를 "corrected", corrected_data에 수정된 본체 전체를 담아 반환하십시오.
   - 심각한 문제가 있어 수동 확인이 필요하다면 status를 "flagged"로 하십시오.

인사말이나 설명 없이 반드시 아래 JSON 포맷으로만 응답하십시오:
{
  "status": "valid" | "corrected" | "flagged",
  "reason": "검수 결과에 대한 간략한 요약 설명 (수정된 사항 기술)",
  "corrected_data": null | {
    "word": "원형 단어",
    "reading": "히라가나/가타카나 읽기",
    "romaji": "소문자 헵번식 로마자 표기",
    "jlpt_level": "N5" | "N4" | "N3" | "N2" | "N1" | null,
    "kanji_info": {
      "한자1자": { "meaning_ko": "한국어 훈/뜻", "meaning_en": "English kanji meaning", "onyomi": "음독(가타카나)", "kunyomi": "훈독(히라가나)" }
    },
    "pos": ["품사"],
    "meaning_ko": { "품사": ["뜻"] },
    "meaning_en": { "품사": ["뜻"] },
    "difficulty": 1 | 2 | 3 | 4 | 5 | 6,
    "conjugations": {}
  },
  "distractors": null | [
    { "id": "기존 오답 ID (새로 대체/추가한 경우 빈 문자열)", "word": "오답 단어", "meaning_ko": "한국어 뜻", "meaning_en": "영어 뜻" }
  ]
}`;

export function buildAutoVerifyPrompt(params: {
  word: Record<string, unknown>;
  distractors: Array<{
    id: number | string;
    word: string;
    meaning_ko: string | null;
    meaning_en: string | null;
  }>;
  contextSentences: ContextSentence[];
  targetDistractorCount: number;
  customTemplate?: string | null;
}): string {
  const { word, distractors, contextSentences, targetDistractorCount, customTemplate } = params;
  const missingDistractorCount = Math.max(0, targetDistractorCount - distractors.length);
  const limitedContext = contextSentences.slice(0, 3);
  const wordDataJson = JSON.stringify({
    id: word.id,
    word: word.word,
    reading: word.reading ?? null,
    romaji: word.romaji ?? null,
    jlpt_level: word.jlpt_level ?? null,
    kanji_info: word.kanji_info ?? {},
    lang_code: word.lang_code,
    pos: word.pos,
    meaning_ko: word.meaning_ko,
    meaning_en: word.meaning_en,
    difficulty: word.difficulty || 1,
    conjugations: word.conjugations ?? {},
    context_sentences: limitedContext,
    distractors,
  }, null, 2);

  const distractorCountRule = missingDistractorCount > 0
    ? `기존 오답이 ${MIN_DISTRACTOR_COUNT}개 미만이므로 새 오답을 ${missingDistractorCount}개 생성하여 총 ${targetDistractorCount}개를 최상위 distractors 배열로 반환하고, 새 항목의 id는 빈 문자열 ""로 반환하십시오.`
    : `기존 오답이 이미 ${MIN_DISTRACTOR_COUNT}개 이상이므로 모든 오답이 적합하면 최상위 distractors를 null로 반환하고, 교체가 필요할 때만 새 오답을 추가하지 말고 최종 ${distractors.length}개 전체를 최상위 distractors 배열로 반환하십시오.`;

  const template = typeof customTemplate === 'string' && customTemplate.trim()
    ? customTemplate
    : DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE;
  const hasWordDataPlaceholder = template.includes('{{WORD_DATA_JSON}}');

  const replacements: Array<[string, string]> = [
    ['{{MIN_DISTRACTOR_COUNT}}', String(MIN_DISTRACTOR_COUNT)],
    ['{{WORD_DATA_JSON}}', wordDataJson],
    ['{{POS_LIST}}', PROMPT_POS_LIST],
    ['{{ORIGINAL_DISTRACTOR_COUNT}}', String(distractors.length)],
    ['{{TARGET_DISTRACTOR_COUNT}}', String(targetDistractorCount)],
    ['{{DISTRACTOR_COUNT_RULE}}', distractorCountRule],
  ];

  let rendered = template;
  for (const [token, value] of replacements) {
    rendered = rendered.split(token).join(value);
  }

  if (!hasWordDataPlaceholder) {
    rendered = `${rendered}\n\n[단어 및 오답 데이터]\n${wordDataJson}`;
  }

  return rendered;
}

export const AUTO_VERIFY_SESSION_DRAFT_TYPE_PREFIX = 'word_auto_verify_session';

export type AutoVerifyBatchSize = 5 | 10 | 20 | 'all';

export function buildAutoVerifySessionDraftType(scope?: string | null): string {
  const raw = typeof scope === 'string' ? scope.trim() : '';
  if (!raw || raw === 'words') {
    return AUTO_VERIFY_SESSION_DRAFT_TYPE_PREFIX;
  }
  const sanitized = raw.replace(/[^a-zA-Z0-9:_-]/g, '_').slice(0, 80);
  if (!sanitized || sanitized === 'words') {
    return AUTO_VERIFY_SESSION_DRAFT_TYPE_PREFIX;
  }
  return `${AUTO_VERIFY_SESSION_DRAFT_TYPE_PREFIX}:${sanitized}`;
}

export function resolveAutoVerifyRequestCount(
  batchSize: AutoVerifyBatchSize,
  pendingCount: number
): number {
  const safePending = Math.max(0, pendingCount);
  if (batchSize === 'all') {
    return safePending;
  }
  return Math.min(batchSize, safePending);
}

export function chunkArray<T>(items: T[], size: number): T[][] {
  const chunkSize = Math.max(1, Math.floor(size));
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

export function reconcileSavedSessionResults<
  TItem extends { id: number },
  TAction extends string,
>(
  session: {
    results: TItem[];
    decisionsByWordId: Record<number, TAction>;
    currentIndex: number;
  },
  existingWordsById?: Map<number, { is_verified?: boolean | null }>
): {
  results: TItem[];
  decisionsByWordId: Record<number, TAction>;
  currentIndex: number;
  unresolvedCount: number;
  totalCount: number;
} {
  const filteredResults = existingWordsById
    ? session.results.filter((item) => existingWordsById.has(item.id))
    : [...session.results];

  const nextDecisions: Record<number, TAction> = {};
  for (const item of filteredResults) {
    const existingDecision = session.decisionsByWordId[item.id];
    if (existingDecision) {
      nextDecisions[item.id] = existingDecision;
      continue;
    }
    if (existingWordsById?.get(item.id)?.is_verified === true) {
      nextDecisions[item.id] = 'confirm' as TAction;
    }
  }

  let unresolvedCount = 0;
  let firstUnresolvedIndex = -1;
  filteredResults.forEach((item, index) => {
    if (!nextDecisions[item.id]) {
      unresolvedCount += 1;
      if (firstUnresolvedIndex === -1) {
        firstUnresolvedIndex = index;
      }
    }
  });

  let nextIndex = 0;
  if (filteredResults.length > 0) {
    const clampedIndex = Math.max(0, Math.min(session.currentIndex || 0, filteredResults.length - 1));
    if (!nextDecisions[filteredResults[clampedIndex].id]) {
      nextIndex = clampedIndex;
    } else if (firstUnresolvedIndex !== -1) {
      nextIndex = firstUnresolvedIndex;
    }
  }

  return {
    results: filteredResults,
    decisionsByWordId: nextDecisions,
    currentIndex: nextIndex,
    unresolvedCount,
    totalCount: filteredResults.length,
  };
}
