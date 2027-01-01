export const MAX_VERIFY_BATCH_SIZE = 10;
export const MIN_DISTRACTOR_COUNT = 8;

const VERIFY_STATUSES = new Set(['valid', 'corrected', 'flagged']);

export const ALLOWED_POS = new Set([
  'noun',
  'verb',
  'adj',
  'adv',
  'prep',
  'conj',
  'pron',
  'det',
  'num',
  'interj',
  'particle',
  'auxiliary',
]);

export const POS_ALIASES: Record<string, string> = {
  noun: 'noun',
  n: 'noun',
  propn: 'noun',
  verb: 'verb',
  v: 'verb',
  adjective: 'adj',
  adj: 'adj',
  adverb: 'adv',
  adv: 'adv',
  preposition: 'prep',
  prep: 'prep',
  adp: 'prep',
  conjunction: 'conj',
  conj: 'conj',
  pronoun: 'pron',
  pron: 'pron',
  determiner: 'det',
  article: 'det',
  det: 'det',
  number: 'num',
  numeral: 'num',
  num: 'num',
  interjection: 'interj',
  interj: 'interj',
  particle: 'particle',
  part: 'particle',
  auxiliary: 'auxiliary',
  aux: 'auxiliary',
};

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

export function normalizePosList(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of values) {
    if (typeof raw !== 'string') continue;
    const normalized = POS_ALIASES[raw.toLowerCase().trim()];
    if (!normalized || !ALLOWED_POS.has(normalized) || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(normalized);
  }

  return result;
}

export function normalizeMeaningRecord(
  value: unknown,
  fallbackPos: string[] = []
): Record<string, string[]> {
  if (!isRecord(value)) return {};

  const result: Record<string, string[]> = {};
  const allowedFallbackSet = new Set(normalizePosList(fallbackPos));

  for (const [rawKey, rawMeanings] of Object.entries(value)) {
    const normalizedKey = POS_ALIASES[rawKey.toLowerCase().trim()];
    const targetKey = normalizedKey && ALLOWED_POS.has(normalizedKey)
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

  if (!Array.isArray(value.distractors)) {
    throw new Error(`corrected_data.distractors는 최소 ${MIN_DISTRACTOR_COUNT}개 이상의 배열이어야 합니다.`);
  }

  const meaning_ko = validateMeaningMap(value.meaning_ko, 'corrected_data.meaning_ko', pos);
  const meaning_en = validateMeaningMap(value.meaning_en, 'corrected_data.meaning_en', pos);
  const forbiddenWords = new Set(
    [sourceWord, word]
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().toLocaleLowerCase())
  );
  const seenDistractors = new Set<string>();
  const distractors: VerifiedDistractor[] = [];
  value.distractors.forEach((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`corrected_data.distractors[${index}]는 객체여야 합니다.`);
    }
    if (
      item.id !== undefined &&
      typeof item.id !== 'string' &&
      typeof item.id !== 'number'
    ) {
      throw new Error(`corrected_data.distractors[${index}].id 형식이 올바르지 않습니다.`);
    }

    const distractorWord = requireNonEmptyString(item.word, `corrected_data.distractors[${index}].word`);
    const meaningKo = requireNonEmptyString(item.meaning_ko, `corrected_data.distractors[${index}].meaning_ko`);
    const meaningEn = requireNonEmptyString(item.meaning_en, `corrected_data.distractors[${index}].meaning_en`);
    const normalizedWord = distractorWord.toLocaleLowerCase();
    if (forbiddenWords.has(normalizedWord)) {
      throw new Error(`corrected_data.distractors[${index}]가 원본 또는 교정 단어와 같습니다.`);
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
    throw new Error(`중복 제거 후 corrected_data.distractors는 최소 ${MIN_DISTRACTOR_COUNT}개 이상이어야 합니다. (현재 ${distractors.length}개)`);
  }
  if (
    expectedDistractorCount !== undefined &&
    distractors.length !== expectedDistractorCount
  ) {
    throw new Error(`중복 제거 후 corrected_data.distractors는 최종 오답 ${expectedDistractorCount}개 전체를 반환해야 합니다. (현재 ${distractors.length}개)`);
  }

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
  }
): VerifiedAiResult {
  if (!isRecord(value) || typeof value.status !== 'string' || !VERIFY_STATUSES.has(value.status)) {
    throw new Error('status는 "valid", "corrected", "flagged" 중 하나여야 합니다.');
  }

  const status = value.status as VerifiedAiResult['status'];
  const reason = requireNonEmptyString(value.reason, 'reason');
  const correctedData = value.corrected_data === null || value.corrected_data === undefined
    ? null
    : validateCorrectedWordData(value.corrected_data, {
        sourceWord: options.sourceWord,
        expectedDistractorCount: options.expectedDistractorCount,
        langCode: options.langCode,
      });

  if ((status === 'corrected' || options.requiresCorrectedData) && correctedData === null) {
    throw new Error('오답 생성 또는 교정이 필요한 경우 corrected_data가 필요합니다.');
  }

  return {
    status: correctedData ? 'corrected' : status,
    reason,
    corrected_data: correctedData,
  };
}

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
}): string {
  const { word, distractors, contextSentences, targetDistractorCount } = params;
  const missingDistractorCount = Math.max(0, targetDistractorCount - distractors.length);
  const limitedContext = contextSentences.slice(0, 3);

  return `
당신은 일본어 사전 편집자 및 어학 퀴즈 검수 전문가입니다.
제시된 단어 본체 정보, 연결 예문 문맥, 그리고 혼동 어휘(오답) 데이터를 퀴즈 적합성 기준에 맞춰 검수 및 교정하십시오.
기존 오답이 ${MIN_DISTRACTOR_COUNT}개 미만이면 부족한 수만큼 새 오답을 생성하여 총 ${MIN_DISTRACTOR_COUNT}개 이상을 보장하십시오.

[단어 및 오답 데이터]
${JSON.stringify({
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
}, null, 2)}

[검수 및 교정 지침]
1. 단어 본체 검수:
   - context_sentences가 주어지면 동형이의어(예: 開く あく/ひらく, 辛い からい/つらい, 行く/行う 등)는 반드시 문맥에 맞는 reading·romaji·뜻으로 검수/교정하십시오.
   - 한자/가나 표기 오류가 있는지 확인하고, 필요시 사전 기본형으로 수정하십시오.
   - reading은 한자·괄호·부가 설명 없는 순수 히라가나 또는 가타카나 읽기로 작성하십시오.
   - romaji는 소문자 헵번식 로마자 표기로 작성하십시오(예: taberu, koohii, kaigi).
   - jlpt_level은 "N5", "N4", "N3", "N2", "N1" 중 하나(해당 없으면 null)로 작성하십시오.
   - difficulty는 JLPT 기준 정수(1: 입문, 2: N5, 3: N4, 4: N3, 5: N2, 6: N1)로 평가하십시오.
   - 품사(pos)는 반드시 "noun", "verb", "adj", "adv", "prep", "conj", "pron", "det", "num", "interj", "particle", "auxiliary" 중 하나를 사용하고, 뜻(meaning_ko, meaning_en)의 품사 키도 동일한 축약형으로 맞추십시오.
   - 조사는 "particle", 조동사는 "auxiliary", 수사는 "num"을 사용하십시오.
   - 뜻에서 원어(일본어)는 제거하고 순수한 번역어(KO/EN)만 남기십시오.
   - 동사의 경우 conjugations에 { group, dictionary, polite, te, past, negative, past_negative, potential, volitional, passive, causative } 키를 사용하고, 형용사의 경우 { group, dictionary, polite, te, past, negative, past_negative } 키만 사용하며, 그 외 품사는 빈 객체 {}로 반환하십시오. (group: "godan" | "ichidan" | "irregular" | "i-adj" | "na-adj")
   - kanji_info는 단어에 한자가 포함된 경우 각 한자 1자씩 { "meaning_ko": "한국어 훈/뜻", "meaning_en": "English kanji meaning", "onyomi": "음독(가타카나)", "kunyomi": "훈독(히라가나)" }로 작성하고, 가나/외래어만 있으면 빈 객체 {}로 반환하십시오.
   - 일본어 단어의 gender는 JSON null, declensions는 빈 객체 {}로 반환하십시오.
2. 오답(distractors) 검수 (퀴즈 유효성):
   - 입력된 기존 오답 ${distractors.length}개 전체를 빠짐없이 검수하십시오.
   - 반환하는 distractors 배열은 중복 없이 반드시 정확히 ${targetDistractorCount}개여야 합니다.
   - ${missingDistractorCount > 0
     ? `기존 오답이 ${MIN_DISTRACTOR_COUNT}개 미만이므로 새 오답을 ${missingDistractorCount}개 생성하고, 새 항목의 id는 빈 문자열 ""로 반환하십시오.`
     : `기존 오답이 이미 ${MIN_DISTRACTOR_COUNT}개 이상이므로 새 오답을 추가하지 말고 기존 ${distractors.length}개 전체만 검수하십시오.`}
   - 오답이 원본 단어의 활용형(예: 食べる의 食べます/食べて/食べた 등)이라면 반드시 교체하십시오.
   - 오답의 meaning_ko/meaning_en이 원본 뜻과 겹치면 교체하십시오.
   - 오답 단어는 실제 일본어 단어여야 하며 사전 기본형으로 제시하십시오.
   - 오답이 비어 있거나 중복되거나 원본 단어와 똑같지 않게 하십시오.
   - 오류가 발견된 오답은 적절한 일본어 오답으로 대체하여 최종 오답 개수를 ${targetDistractorCount}개로 맞추십시오.
3. 최종 판정 (status):
   - 오류가 전혀 없고 완벽하면 status를 "valid"로 하십시오.
   - 하나라도 수정 사항(읽기/로마자/JLPT/한자정보/난이도/품사/뜻/활용형/오답 등)이 있으면 status를 "corrected"로 하십시오.
   - 심각한 문제가 있어 수동 확인이 필요하다면 status를 "flagged"로 하십시오.

인사말이나 설명 없이 반드시 아래 JSON 포맷으로만 응답하십시오:
{
  "status": "valid" | "corrected" | "flagged",
  "reason": "검수 결과에 대한 간략한 요약 설명 (수정된 사항 기술)",
  "corrected_data": {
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
    "gender": null,
    "difficulty": 1 | 2 | 3 | 4 | 5 | 6,
    "conjugations": {},
    "declensions": {},
    "distractors": [
      { "id": "기존 오답 ID (새로 대체/추가한 경우 빈 문자열)", "word": "오답 단어", "meaning_ko": "한국어 뜻", "meaning_en": "영어 뜻" }
    ]
  }
}
`;
}
