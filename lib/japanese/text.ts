export type RubyToken = {
  surface: string;
  reading?: string | null;
};

export interface JapaneseConjugations {
  group?: string | null;
  dictionary?: string | null;
  polite?: string | null;
  te?: string | null;
  past?: string | null;
  negative?: string | null;
  past_negative?: string | null;
  potential?: string | null;
  volitional?: string | null;
  passive?: string | null;
  causative?: string | null;
}

const JAPANESE_CHAR_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\u3400-\u4DBF々ヶ]/;
const KANJI_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF々]/;
const KATAKANA_REGEX = /[\u30A0-\u30FF]/;
const EDGE_PUNCTUATION_REGEX =
  /^[¡¿"'“”‘’()[\]{}.,!?;:。、！？「」『』（）・…〜～]+|[¡¿"'“”‘’()[\]{}.,!?;:。、！？「」『』（）・…〜～]+$/g;

const SMALL_COMBINING_KANA = new Set([
  'ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ',
  'ャ', 'ュ', 'ョ', 'ァ', 'ィ', 'ゥ', 'ェ', 'ォ',
]);

const JAPANESE_PARTICLES_AND_AUX = new Set([
  'は', 'が', 'を', 'に', 'へ', 'で', 'と', 'も', 'の', 'か', 'ね', 'よ', 'な', 'わ', 'や',
  'から', 'まで', 'より', 'けど', 'ので', 'のに',
  'です', 'ます', 'でした', 'ました', 'ません', 'ない', 'たい', 'て', 'た', 'だ', 'ください',
]);

const HIRAGANA_DISTRACTORS = [
  'あ', 'い', 'う', 'え', 'お',
  'か', 'き', 'く', 'け', 'こ',
  'さ', 'し', 'す', 'せ', 'そ',
  'た', 'ち', 'つ', 'て', 'と',
  'な', 'に', 'ぬ', 'ね', 'の',
  'は', 'ひ', 'ふ', 'へ', 'ほ',
  'ま', 'み', 'む', 'め', 'も',
  'ら', 'り', 'る', 'れ', 'ろ',
];

const KATAKANA_DISTRACTORS = [
  'ア', 'イ', 'ウ', 'エ', 'オ',
  'カ', 'キ', 'ク', 'ケ', 'コ',
  'サ', 'シ', 'ス', 'セ', 'ソ',
  'タ', 'チ', 'ツ', 'テ', 'ト',
  'ナ', 'ニ', 'ヌ', 'ネ', 'ノ',
  'ハ', 'ヒ', 'フ', 'ヘ', 'ホ',
  'マ', 'ミ', 'ム', 'メ', 'モ',
  'ラ', 'リ', 'ル', 'レ', 'ロ',
];

const GROUP_LABELS: Record<string, { ko: string; en: string }> = {
  godan: { ko: '5단 동사 (う동사)', en: 'Godan verb' },
  ichidan: { ko: '1단 동사 (る동사)', en: 'Ichidan verb' },
  irregular: { ko: '불규칙 동사', en: 'Irregular verb' },
  'i-adj': { ko: 'い형용사', en: 'i-adjective' },
  'na-adj': { ko: 'な형용사', en: 'na-adjective' },
};

const CONJUGATION_FIELDS: Array<{ key: keyof Omit<JapaneseConjugations, 'group'>; ko: string; en: string }> = [
  { key: 'dictionary', ko: '사전형', en: 'Dictionary' },
  { key: 'polite', ko: 'ます형', en: 'Polite' },
  { key: 'te', ko: 'て형', en: 'Te-form' },
  { key: 'past', ko: 'た형', en: 'Past' },
  { key: 'negative', ko: 'ない형', en: 'Negative' },
  { key: 'past_negative', ko: '과거 부정', en: 'Past negative' },
  { key: 'potential', ko: '가능형', en: 'Potential' },
  { key: 'volitional', ko: '의지형', en: 'Volitional' },
  { key: 'passive', ko: '수동형', en: 'Passive' },
  { key: 'causative', ko: '사역형', en: 'Causative' },
];

export function hasJapaneseCharacters(text: string): boolean {
  return Boolean(text && JAPANESE_CHAR_REGEX.test(text));
}

export function hasKanji(text: string): boolean {
  return Boolean(text && KANJI_REGEX.test(text));
}

export function stripEdgePunctuation(text: string): string {
  return text.trim().replace(EDGE_PUNCTUATION_REGEX, '').trim();
}

export function normalizeRubyTokens(raw: unknown): RubyToken[] {
  if (!Array.isArray(raw)) return [];

  const tokens: RubyToken[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const surface = typeof record.surface === 'string' ? record.surface : '';
    if (!surface) continue;
    const reading = typeof record.reading === 'string' && record.reading.trim()
      ? record.reading.trim()
      : undefined;
    tokens.push(reading ? { surface, reading } : { surface });
  }
  return tokens;
}

export function splitJapaneseSpellingTiles(text: string): string[] {
  const tiles: string[] = [];
  for (const char of Array.from(text)) {
    if (!char.trim()) continue;
    if (SMALL_COMBINING_KANA.has(char) && tiles.length > 0) {
      tiles[tiles.length - 1] += char;
    } else {
      tiles.push(char);
    }
  }
  return tiles;
}

export function segmentJapaneseScrambleChunks(
  sentence: string,
  storedChunks?: string[] | null,
): string[] {
  if (Array.isArray(storedChunks)) {
    const cleaned = storedChunks
      .map((chunk) => (typeof chunk === 'string' ? stripEdgePunctuation(chunk) : ''))
      .filter(Boolean);
    if (cleaned.length >= 2) {
      return cleaned;
    }
  }

  const trimmed = sentence.trim();
  if (!trimmed) return [];

  const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
  const rawSegments: string[] = [];
  for (const part of segmenter.segment(trimmed)) {
    const cleaned = stripEdgePunctuation(part.segment);
    if (cleaned) {
      rawSegments.push(cleaned);
    }
  }

  if (rawSegments.length <= 2) return rawSegments;

  const merged: string[] = [];
  for (const segment of rawSegments) {
    if (merged.length > 0 && JAPANESE_PARTICLES_AND_AUX.has(segment)) {
      merged[merged.length - 1] += segment;
    } else {
      merged.push(segment);
    }
  }

  return merged.length >= 2 ? merged : rawSegments;
}

export function getJapaneseSpellingDistractors(realTiles: string[], count = 3): string[] {
  const existing = new Set(realTiles);
  const katakanaCount = realTiles.filter((tile) => KATAKANA_REGEX.test(tile)).length;
  const pool = katakanaCount > realTiles.length / 2 ? KATAKANA_DISTRACTORS : HIRAGANA_DISTRACTORS;

  const distractors: string[] = [];
  for (const candidate of pool) {
    if (distractors.length >= count) break;
    if (!existing.has(candidate)) {
      distractors.push(candidate);
    }
  }
  return distractors;
}

export function extractJapaneseConjugationRows(
  conjugations: unknown,
  language: 'ko' | 'en',
): { groupLabel: string | null; rows: Array<{ key: string; label: string; value: string }> } {
  if (!conjugations || typeof conjugations !== 'object' || Array.isArray(conjugations)) {
    return { groupLabel: null, rows: [] };
  }

  const record = conjugations as Record<string, unknown>;
  const rows: Array<{ key: string; label: string; value: string }> = [];

  for (const field of CONJUGATION_FIELDS) {
    const rawValue = record[field.key];
    if (typeof rawValue === 'string' && rawValue.trim()) {
      rows.push({
        key: field.key,
        label: field[language],
        value: rawValue.trim(),
      });
    }
  }

  if (rows.length === 0) {
    return { groupLabel: null, rows: [] };
  }

  const rawGroup = typeof record.group === 'string' ? record.group.trim().toLowerCase() : '';
  const groupLabel = rawGroup ? (GROUP_LABELS[rawGroup]?.[language] ?? rawGroup) : null;

  return { groupLabel, rows };
}
