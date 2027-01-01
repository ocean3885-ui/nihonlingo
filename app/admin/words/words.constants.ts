export const POS_MAP: Record<string, string> = {
  noun: '명사',
  verb: '동사',
  adjective: '형용사',
  adverb: '부사',
  pronoun: '대명사',
  preposition: '전치사',
  conjunction: '접속사',
  interjection: '감탄사',
  article: '관사',
  determiner: '한정사',
  numeral: '수사',
  particle: '조사',
  auxiliary: '조동사',
  adj: '형용사',
  adv: '부사',
  n: '명사',
  v: '동사',
  prep: '전치사',
  pron: '대명사',
  conj: '접속사',
  det: '한정사',
  adp: '전치사',
  aux: '조동사',
  part: '조사',
  propn: '고유명사',
  num: '수사',
};

export const POS_OPTIONS = [
  { value: 'noun', label: '명사 (Noun)' },
  { value: 'verb', label: '동사 (Verb)' },
  { value: 'adjective', label: '형용사 (Adjective)' },
  { value: 'adverb', label: '부사 (Adverb)' },
  { value: 'particle', label: '조사 (Particle)' },
  { value: 'auxiliary', label: '조동사 (Auxiliary)' },
  { value: 'pronoun', label: '대명사 (Pronoun)' },
  { value: 'preposition', label: '전치사 (Preposition)' },
  { value: 'conjunction', label: '접속사 (Conjunction)' },
  { value: 'numeral', label: '수사 (Numeral)' },
  { value: 'interjection', label: '감탄사 (Interjection)' },
];

export const GENDER_OPTIONS = [
  { value: '', label: '없음 (None)' },
  { value: 'M', label: '남성 (Masculine)' },
  { value: 'F', label: '여성 (Feminine)' },
  { value: 'N', label: '중성 (Neuter)' },
];

export const DIFFICULTY_OPTIONS = [
  { value: 1, label: '입문' },
  { value: 2, label: 'N5' },
  { value: 3, label: 'N4' },
  { value: 4, label: 'N3' },
  { value: 5, label: 'N2' },
  { value: 6, label: 'N1' },
];

export const TARGET_DISTRACTOR_COUNT = 8;
export const WORDS_PER_PAGE = 100;
