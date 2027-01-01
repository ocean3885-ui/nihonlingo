import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const {
  MIN_DISTRACTOR_COUNT,
  buildAutoVerifyPrompt,
  normalizeMeaningRecord,
  normalizePosList,
  validateAutoVerifyAiResult,
  validateCorrectedWordData,
} = loadModules()('lib/words/auto-verify.ts');

function makeDistractors(count = MIN_DISTRACTOR_COUNT) {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    word: `単語${index + 1}`,
    meaning_ko: `뜻 ${index + 1}`,
    meaning_en: `meaning ${index + 1}`,
  }));
}

test('validates Japanese word fields including reading, romaji, jlpt_level, kanji_info, and 8 distractors', () => {
  const result = validateCorrectedWordData(
    {
      word: '食べる',
      reading: ' たべる ',
      romaji: ' TABERU ',
      jlpt_level: 'n5',
      kanji_info: {
        食: { meaning_ko: '먹을 식', meaning_en: 'eat, food', onyomi: 'ショク', kunyomi: 'た.べる' },
        '': { meaning_ko: '무시됨', meaning_en: 'ignored', onyomi: '', kunyomi: '' },
      },
      pos: ['verb'],
      meaning_ko: { verb: ['먹다'] },
      meaning_en: { verb: ['to eat'] },
      gender: 'm',
      declensions: { plural: 'should be stripped' },
      difficulty: 2,
      conjugations: {
        group: 'ICHIDAN',
        dictionary: '食べる',
        polite: '食べます',
        unused_empty: '   ',
        legacy_obj: { s1: 'x' },
      },
      distractors: makeDistractors(8),
    },
    { sourceWord: '食べる', expectedDistractorCount: 8, langCode: 'ja' },
  );

  assert.equal(result.reading, 'たべる');
  assert.equal(result.romaji, 'taberu');
  assert.equal(result.jlpt_level, 'N5');
  assert.deepEqual(result.kanji_info, {
    食: { meaning_ko: '먹을 식', meaning_en: 'eat, food', onyomi: 'ショク', kunyomi: 'た.べる' },
  });
  assert.equal(result.gender, null);
  assert.deepEqual(result.declensions, {});
  assert.deepEqual(result.conjugations, {
    group: 'ichidan',
    dictionary: '食べる',
    polite: '食べます',
  });
  assert.equal(result.distractors.length, 8);
});

test('accepts Japanese particle and auxiliary POS values', () => {
  const result = validateAutoVerifyAiResult(
    {
      status: 'corrected',
      reason: '품사 정규화',
      corrected_data: {
        word: 'ます',
        reading: 'ます',
        romaji: 'masu',
        jlpt_level: 'N5',
        kanji_info: {},
        pos: ['auxiliary', 'part'],
        meaning_ko: { auxiliary: ['정중 어미'], particle: ['종결'] },
        meaning_en: { auxiliary: ['polite ending'], particle: ['ending'] },
        gender: null,
        difficulty: 2,
        conjugations: {},
        declensions: {},
        distractors: makeDistractors(8),
      },
    },
    { sourceWord: 'ます', expectedDistractorCount: 8, requiresCorrectedData: true, langCode: 'ja' },
  );

  assert.equal(result.status, 'corrected');
  assert.deepEqual(result.corrected_data?.pos, ['auxiliary', 'particle']);
});

test('rejects CEFR difficulty 7, fewer than 8 distractors, post-dedupe shortages, and source word duplicates', () => {
  const basePayload = {
    word: '飲む',
    reading: 'のむ',
    romaji: 'nomu',
    jlpt_level: 'N5',
    kanji_info: {},
    pos: ['verb'],
    meaning_ko: { verb: ['마시다'] },
    meaning_en: { verb: ['to drink'] },
    gender: null,
    difficulty: 2,
    conjugations: {},
    declensions: {},
    distractors: makeDistractors(8),
  };

  assert.throws(
    () => validateCorrectedWordData({ ...basePayload, difficulty: 7 }, { langCode: 'ja' }),
    /1~6/,
  );

  assert.throws(
    () => validateCorrectedWordData({ ...basePayload, distractors: makeDistractors(6) }, { langCode: 'ja' }),
    /8개/,
  );

  const duplicatedDistractors = makeDistractors(8);
  duplicatedDistractors[7] = { ...duplicatedDistractors[0], id: 8 };
  assert.throws(
    () => validateCorrectedWordData(
      { ...basePayload, distractors: duplicatedDistractors },
      { sourceWord: '飲む', expectedDistractorCount: 8, langCode: 'ja' },
    ),
    /중복 제거 후/,
  );

  const selfDistractors = makeDistractors(8);
  selfDistractors[0] = { id: 1, word: '飲む', meaning_ko: '마시다', meaning_en: 'to drink' };
  assert.throws(
    () => validateCorrectedWordData(
      { ...basePayload, distractors: selfDistractors },
      { sourceWord: '飲む', expectedDistractorCount: 8, langCode: 'ja' },
    ),
    /원본 또는 교정 단어와 같습니다/,
  );
});

test('buildAutoVerifyPrompt includes context sentences, kanji_info, particle/auxiliary, and 8-distractor rules', () => {
  const prompt = buildAutoVerifyPrompt({
    word: {
      id: 42,
      word: '開く',
      reading: 'あく',
      romaji: 'aku',
      jlpt_level: 'N5',
      kanji_info: {},
      lang_code: 'ja',
      pos: ['verb'],
      meaning_ko: { verb: ['열리다'] },
      meaning_en: { verb: ['to open'] },
      difficulty: 2,
      conjugations: {},
    },
    distractors: makeDistractors(6),
    contextSentences: [
      { sentence: 'ドアが開きます。', translation: '문이 열립니다.', used_as: '開きます' },
      { sentence: '店が開く。', translation: '가게가 열린다.' },
      { sentence: '朝九時に開く。', translation: '아침 9시에 열린다.' },
      { sentence: '4번째 문장은 제외되어야 함', translation: '제외' },
    ],
    targetDistractorCount: 8,
  });

  assert.match(prompt, /ドアが開きます。/);
  assert.doesNotMatch(prompt, /4번째 문장은 제외되어야 함/);
  assert.match(prompt, /kanji_info/);
  assert.match(prompt, /meaning_en.*onyomi.*kunyomi/);
  assert.match(prompt, /"particle"/);
  assert.match(prompt, /"auxiliary"/);
  assert.match(prompt, /정확히 8개/);
  assert.match(prompt, /새 오답을 2개 생성/);
});

test('normalizePosList and normalizeMeaningRecord normalize aliases, string values, and Japanese POS', () => {
  assert.deepEqual(
    normalizePosList(['Verb', 'particle', 'part', 'AUX', 'invalid_pos', 'verb']),
    ['verb', 'particle', 'auxiliary'],
  );

  assert.deepEqual(
    normalizeMeaningRecord(
      {
        v: '먹다, 식사하다, 먹다',
        auxiliary: ['정중 어미'],
        part: '종결 조사',
        ignored: 'skip me',
      },
      ['verb', 'auxiliary', 'particle'],
    ),
    {
      verb: ['먹다', '식사하다'],
      auxiliary: ['정중 어미'],
      particle: ['종결 조사'],
    },
  );
});
