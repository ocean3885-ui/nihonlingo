export type PosLanguage = 'ko' | 'en';

export const POS_DEFINITIONS = [
  {
    code: 'noun',
    ko: '명사',
    en: 'Noun',
    aliases: ['n', 'noun', 'propn', 'sustantivo', 'nombre'],
  },
  {
    code: 'verb',
    ko: '동사',
    en: 'Verb',
    aliases: ['v', 'verb', 'verbo'],
  },
  {
    code: 'adj',
    ko: '형용사',
    en: 'Adjective',
    aliases: ['adj', 'adjective', 'adjetivo', 'i-adj', 'na-adj'],
  },
  {
    code: 'adv',
    ko: '부사',
    en: 'Adverb',
    aliases: ['adv', 'adverb', 'adverbio'],
  },
  {
    code: 'particle',
    ko: '조사',
    en: 'Particle',
    aliases: ['part', 'particle'],
  },
  {
    code: 'auxiliary',
    ko: '조동사',
    en: 'Auxiliary',
    aliases: ['aux', 'auxiliary'],
  },
  {
    code: 'expr',
    ko: '표현',
    en: 'Expression',
    aliases: ['expr', 'expression', 'phrase', 'idiom', 'set phrase'],
  },
  {
    code: 'pron',
    ko: '대명사',
    en: 'Pronoun',
    aliases: ['pron', 'pronoun'],
  },
  {
    code: 'conj',
    ko: '접속사',
    en: 'Conjunction',
    aliases: ['conj', 'conjunction'],
  },
  {
    code: 'interj',
    ko: '감탄사',
    en: 'Interjection',
    aliases: ['interj', 'interjection'],
  },
  {
    code: 'num',
    ko: '수사',
    en: 'Numeral',
    aliases: ['num', 'numeral', 'number'],
  },
  {
    code: 'prep',
    ko: '전치사',
    en: 'Preposition',
    aliases: ['prep', 'preposition', 'adp'],
  },
  {
    code: 'det',
    ko: '한정사',
    en: 'Determiner',
    aliases: ['det', 'determiner', 'art', 'article'],
  },
] as const;

export type PosCode = (typeof POS_DEFINITIONS)[number]['code'];

const POS_DEF_BY_CODE: Readonly<Record<PosCode, (typeof POS_DEFINITIONS)[number]>> =
  Object.fromEntries(POS_DEFINITIONS.map((def) => [def.code, def])) as Record<
    PosCode,
    (typeof POS_DEFINITIONS)[number]
  >;

const SPECIAL_DISPLAY_LABELS: Readonly<Record<string, Record<PosLanguage, string>>> = {
  propn: { ko: '고유명사', en: 'Proper Noun' },
  art: { ko: '관사', en: 'Article' },
  article: { ko: '관사', en: 'Article' },
};

export const ALLOWED_POS_CODES: ReadonlySet<string> = new Set(
  POS_DEFINITIONS.map((def) => def.code),
);

export const POS_ALIAS_MAP: Readonly<Record<string, PosCode>> = Object.fromEntries(
  POS_DEFINITIONS.flatMap((def) =>
    def.aliases.map((alias) => [alias.toLowerCase(), def.code] as const),
  ),
) as Record<string, PosCode>;

export const POS_SELECT_OPTIONS: ReadonlyArray<{
  value: PosCode;
  label: string;
  ko: string;
  en: string;
}> = POS_DEFINITIONS.map((def) => ({
  value: def.code,
  label: `${def.ko} (${def.en})`,
  ko: def.ko,
  en: def.en,
}));

export const PROMPT_POS_LIST = POS_DEFINITIONS.map((def) => `"${def.code}"`).join(', ');

export function normalizePosCode(raw: unknown): PosCode | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.toLowerCase().trim();
  if (!normalized) return null;
  return POS_ALIAS_MAP[normalized] ?? null;
}

export function normalizePosList(values: unknown): PosCode[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<PosCode>();
  const result: PosCode[] = [];

  for (const raw of values) {
    const code = normalizePosCode(raw);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    result.push(code);
  }

  return result;
}

export function formatPosLabel(pos: string, language: PosLanguage = 'ko'): string {
  const trimmed = String(pos || '').trim();
  const lower = trimmed.toLowerCase();
  if (!lower) return '';

  const special = SPECIAL_DISPLAY_LABELS[lower];
  if (special) return special[language];

  const code = normalizePosCode(lower);
  if (!code) return trimmed;
  return POS_DEF_BY_CODE[code][language];
}

export function getPosKeyCandidates(pos: unknown): string[] {
  const raw = String(pos || '').trim().toLowerCase();
  if (!raw) return [];

  const code = normalizePosCode(raw);
  if (!code) return [raw];

  return Array.from(new Set([code, ...POS_DEF_BY_CODE[code].aliases, raw]));
}
