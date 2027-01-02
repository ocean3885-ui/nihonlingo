import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const {
  AUTO_VERIFY_PROMPT_PLACEHOLDERS,
  DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
  MIN_DISTRACTOR_COUNT,
  buildAutoVerifyPrompt,
  buildAutoVerifySessionDraftType,
  chunkArray,
  classifyAutoVerifyResult,
  deriveDifficultyFromJlpt,
  getWordBodyFieldChanges,
  isAutoVerifySafeCategory,
  normalizeMeaningRecord,
  normalizePosList,
  reconcileSavedSessionResults,
  resolveAutoVerifyRequestCount,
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
  assert.match(prompt, /"expr"/);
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

test('DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE exposes all placeholders and buildAutoVerifyPrompt safely applies custom templates', () => {
  for (const { token } of AUTO_VERIFY_PROMPT_PLACEHOLDERS) {
    assert.ok(
      DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE.includes(token),
      `missing placeholder ${token} in default prompt template`,
    );
  }

  const customWithDollar = buildAutoVerifyPrompt({
    word: {
      id: 99,
      word: 'テスト',
      reading: 'てすと',
      romaji: 'tesuto',
      jlpt_level: 'N5',
      kanji_info: {},
      lang_code: 'ja',
      pos: ['noun'],
      meaning_ko: { noun: ['$100 시험 $&'] },
      meaning_en: { noun: ['$100 test'] },
      difficulty: 2,
      conjugations: {},
    },
    distractors: makeDistractors(6),
    contextSentences: [],
    targetDistractorCount: 8,
    customTemplate: 'CUSTOM({{ORIGINAL_DISTRACTOR_COUNT}}->{{TARGET_DISTRACTOR_COUNT}}|{{MIN_DISTRACTOR_COUNT}}): {{WORD_DATA_JSON}} | {{POS_LIST}} | {{DISTRACTOR_COUNT_RULE}}',
  });

  assert.match(customWithDollar, /^CUSTOM\(6->8\|8\):/);
  assert.ok(customWithDollar.includes('$100 시험 $&'));
  assert.ok(customWithDollar.includes('"expr"'));
  assert.ok(customWithDollar.includes('새 오답을 2개 생성'));

  const customWithoutDataToken = buildAutoVerifyPrompt({
    word: {
      id: 100,
      word: '本',
      lang_code: 'ja',
      pos: ['noun'],
      meaning_ko: { noun: ['책'] },
      meaning_en: { noun: ['book'] },
      difficulty: 2,
    },
    distractors: makeDistractors(8),
    contextSentences: [],
    targetDistractorCount: 8,
    customTemplate: '커스텀 지침만 있는 프롬프트',
  });

  assert.match(customWithoutDataToken, /커스텀 지침만 있는 프롬프트/);
  assert.match(customWithoutDataToken, /\[단어 및 오답 데이터\]/);
  assert.match(customWithoutDataToken, /"word": "本"/);
});

test('deriveDifficultyFromJlpt maps JLPT levels and DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE includes unified rules', () => {
  assert.equal(deriveDifficultyFromJlpt('N5'), 2);
  assert.equal(deriveDifficultyFromJlpt('n1'), 6);
  assert.equal(deriveDifficultyFromJlpt('N5', 4), 4);
  assert.equal(deriveDifficultyFromJlpt(null, 1), 1);
  assert.equal(deriveDifficultyFromJlpt(null, 9), undefined);
  assert.equal(deriveDifficultyFromJlpt('invalid'), undefined);

  assert.match(DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE, /jlpt_level과 반드시 일치/);
  assert.match(DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE, /핵심 뜻 1~3개/);
});

test('classifyAutoVerifyResult classifies valid, distractors_only, word_corrected, and flagged accurately', () => {
  const baseWord = {
    lang_code: 'ja',
    word: '食べる',
    reading: 'たべる',
    romaji: 'taberu',
    jlpt_level: 'N5',
    kanji_info: {
      食: { meaning_ko: '먹을 식', meaning_en: 'eat', onyomi: 'ショク', kunyomi: 'た.べる' },
    },
    pos: ['verb'],
    meaning_ko: { verb: ['먹다'] },
    meaning_en: { verb: ['to eat'] },
    gender: null,
    declensions: {},
    conjugations: { group: 'ichidan', dictionary: '食べる', polite: '食べます' },
    difficulty: 2,
    distractors: [],
  };

  assert.equal(
    classifyAutoVerifyResult({
      status: 'valid',
      original_data: { ...baseWord, distractors: makeDistractors(8) },
      corrected_data: null,
    }),
    'valid',
  );

  assert.equal(
    classifyAutoVerifyResult({
      status: 'flagged',
      original_data: baseWord,
      corrected_data: null,
    }),
    'flagged',
  );

  assert.equal(
    classifyAutoVerifyResult({
      status: 'corrected',
      original_data: baseWord,
      corrected_data: { ...baseWord, distractors: makeDistractors(8) },
    }),
    'distractors_only',
  );

  // Case, whitespace, and empty-string conjugation leaf differences should stay distractors_only
  assert.equal(
    classifyAutoVerifyResult({
      status: 'corrected',
      original_data: {
        ...baseWord,
        romaji: ' TABERU ',
        jlpt_level: 'n5',
        conjugations: { group: 'ichidan', dictionary: '食べる', polite: '食べます', passive: '' },
      },
      corrected_data: {
        ...baseWord,
        romaji: 'taberu',
        jlpt_level: 'N5',
        conjugations: { group: 'ichidan', dictionary: '食べる', polite: '食べます' },
        distractors: makeDistractors(8),
      },
    }),
    'distractors_only',
  );

  // Any actual word body change must be classified as word_corrected
  const bodyVariants = [
    { reading: 'たべれる' },
    { jlpt_level: 'N4' },
    { kanji_info: { 食: { meaning_ko: '음식 식', meaning_en: 'eat', onyomi: 'ショク', kunyomi: 'た.べる' } } },
    { pos: ['noun'] },
    { meaning_ko: { verb: ['식사하다'] } },
    { conjugations: { group: 'ichidan', dictionary: '食べる', polite: '食べます', te: '食べて' } },
  ];

  for (const patch of bodyVariants) {
    assert.equal(
      classifyAutoVerifyResult({
        status: 'corrected',
        original_data: baseWord,
        corrected_data: { ...baseWord, ...patch, distractors: makeDistractors(8) },
      }),
      'word_corrected',
    );
  }

  // Exact POS code change (e.g. legacy alias part -> particle) must be detected as word_corrected
  const posChanges = getWordBodyFieldChanges(
    { ...baseWord, pos: ['part'] },
    { ...baseWord, pos: ['particle'] },
  );
  assert.equal(posChanges.pos, true);

  // Phantom corrected result with no actual changes collapses to valid
  const existingDistractors = makeDistractors(8);
  assert.equal(
    classifyAutoVerifyResult({
      status: 'corrected',
      original_data: { ...baseWord, distractors: existingDistractors },
      corrected_data: { ...baseWord, distractors: existingDistractors },
    }),
    'valid',
  );

  assert.equal(isAutoVerifySafeCategory('valid'), true);
  assert.equal(isAutoVerifySafeCategory('distractors_only'), true);
  assert.equal(isAutoVerifySafeCategory('word_corrected'), false);
  assert.equal(isAutoVerifySafeCategory('flagged'), false);
});

test('validateAutoVerifyAiResult supports lightweight top-level distractors and nullable corrected_data', () => {
  const originalWordData = {
    lang_code: 'ja',
    word: '食べる',
    reading: 'たべる',
    romaji: 'taberu',
    jlpt_level: 'N5',
    kanji_info: {
      食: { meaning_ko: '먹을 식', meaning_en: 'eat', onyomi: 'ショク', kunyomi: 'た.べる' },
    },
    pos: ['verb'],
    meaning_ko: { verb: ['먹다'] },
    meaning_en: { verb: ['to eat'] },
    gender: null,
    declensions: {},
    conjugations: { group: 'ichidan', dictionary: '食べる', polite: '食べます' },
    difficulty: 2,
    distractors: [],
  };

  // 1. Lightweight distractors-only response (status: valid, corrected_data: null, top-level 8 distractors)
  const distractorsOnly = validateAutoVerifyAiResult(
    {
      status: 'valid',
      reason: '단어 본체 이상 없음, 오답 8개 신규 생성',
      corrected_data: null,
      distractors: makeDistractors(8).map((item) => ({ ...item, id: '' })),
    },
    {
      sourceWord: '食べる',
      expectedDistractorCount: 8,
      requiresCorrectedData: true,
      langCode: 'ja',
      originalWordData,
    },
  );

  assert.equal(distractorsOnly.status, 'corrected');
  assert.equal(distractorsOnly.corrected_data?.word, '食べる');
  assert.equal(distractorsOnly.corrected_data?.reading, 'たべる');
  assert.equal(distractorsOnly.corrected_data?.distractors.length, 8);
  assert.equal(
    classifyAutoVerifyResult({
      status: distractorsOnly.status,
      original_data: originalWordData,
      corrected_data: distractorsOnly.corrected_data,
    }),
    'distractors_only',
  );

  // 2. Lightweight word-body-only correction (corrected_data without nested distractors, top-level distractors: null)
  const existingDistractors = makeDistractors(8);
  const originalWith8 = { ...originalWordData, distractors: existingDistractors };
  const wordOnly = validateAutoVerifyAiResult(
    {
      status: 'corrected',
      reason: '읽기 수정',
      corrected_data: {
        word: '食べる',
        reading: 'たべれる',
        romaji: 'taberu',
        jlpt_level: 'N5',
        kanji_info: originalWordData.kanji_info,
        pos: ['verb'],
        meaning_ko: { verb: ['먹다'] },
        meaning_en: { verb: ['to eat'] },
        gender: null,
        difficulty: 2,
        conjugations: originalWordData.conjugations,
        declensions: {},
      },
      distractors: null,
    },
    {
      sourceWord: '食べる',
      expectedDistractorCount: 8,
      requiresCorrectedData: false,
      langCode: 'ja',
      originalWordData: originalWith8,
    },
  );

  assert.equal(wordOnly.status, 'corrected');
  assert.equal(wordOnly.corrected_data?.reading, 'たべれる');
  assert.equal(wordOnly.corrected_data?.distractors.length, 8);
  assert.equal(
    classifyAutoVerifyResult({
      status: wordOnly.status,
      original_data: originalWith8,
      corrected_data: wordOnly.corrected_data,
    }),
    'word_corrected',
  );

  // 3. Lightweight fully-valid response (corrected_data: null, distractors: null)
  const fullyValid = validateAutoVerifyAiResult(
    {
      status: 'valid',
      reason: '모두 정상',
      corrected_data: null,
      distractors: null,
    },
    {
      sourceWord: '食べる',
      expectedDistractorCount: 8,
      requiresCorrectedData: false,
      langCode: 'ja',
      originalWordData: originalWith8,
    },
  );
  assert.equal(fullyValid.status, 'valid');
  assert.equal(fullyValid.corrected_data, null);
  assert.equal(fullyValid.distractors, null);

  // 4. Validation errors
  assert.throws(
    () => validateAutoVerifyAiResult(
      { status: 'valid', reason: '누락', corrected_data: null, distractors: null },
      { sourceWord: '食べる', expectedDistractorCount: 8, requiresCorrectedData: true, langCode: 'ja' },
    ),
    /corrected_data 또는 distractors/,
  );

  assert.throws(
    () => validateAutoVerifyAiResult(
      { status: 'valid', reason: '타입 오류', corrected_data: null, distractors: 'bad' },
      { sourceWord: '食べる', expectedDistractorCount: 8, requiresCorrectedData: false, langCode: 'ja' },
    ),
    /배열 또는 null/,
  );

  assert.throws(
    () => validateAutoVerifyAiResult(
      { status: 'valid', reason: '개수 부족', corrected_data: null, distractors: makeDistractors(5) },
      { sourceWord: '食べる', expectedDistractorCount: 8, requiresCorrectedData: true, langCode: 'ja' },
    ),
    /distractors/,
  );

  const selfTopLevel = makeDistractors(8);
  selfTopLevel[0] = { id: '', word: '食べる', meaning_ko: '먹다', meaning_en: 'to eat' };
  assert.throws(
    () => validateAutoVerifyAiResult(
      { status: 'valid', reason: '자기 자신', corrected_data: null, distractors: selfTopLevel },
      { sourceWord: '食べる', expectedDistractorCount: 8, requiresCorrectedData: true, langCode: 'ja' },
    ),
    /원본 또는 교정 단어와 같습니다/,
  );

  const dupTopLevel = makeDistractors(8);
  dupTopLevel[7] = { ...dupTopLevel[0], id: '' };
  assert.throws(
    () => validateAutoVerifyAiResult(
      { status: 'valid', reason: '중복', corrected_data: null, distractors: dupTopLevel },
      { sourceWord: '食べる', expectedDistractorCount: 8, requiresCorrectedData: true, langCode: 'ja' },
    ),
    /중복 제거 후/,
  );

  // 5. Prompt template describes lightweight format and omits unused gender/declensions
  assert.match(DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE, /최상위 distractors/);
  assert.match(DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE, /corrected_data는 반드시 null/);
  assert.doesNotMatch(DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE, /"gender"/);
  assert.doesNotMatch(DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE, /"declensions"/);

  // 6. Japanese corrected_data omitting gender/declensions still normalizes to null / {}
  const omittedJa = validateCorrectedWordData(
    {
      word: '食べる',
      reading: 'たべる',
      romaji: 'taberu',
      jlpt_level: 'N5',
      kanji_info: {},
      pos: ['verb'],
      meaning_ko: { verb: ['먹다'] },
      meaning_en: { verb: ['to eat'] },
      difficulty: 2,
      conjugations: {},
      distractors: makeDistractors(8),
    },
    { sourceWord: '食べる', expectedDistractorCount: 8, langCode: 'ja' },
  );
  assert.equal(omittedJa.gender, null);
  assert.deepEqual(omittedJa.declensions, {});
});

test('auto-verify session and chunking helpers handle scopes, counts, slicing, and reconciliation', () => {
  assert.equal(buildAutoVerifySessionDraftType(), 'word_auto_verify_session');
  assert.equal(buildAutoVerifySessionDraftType('words'), 'word_auto_verify_session');
  assert.equal(buildAutoVerifySessionDraftType('bundle:abc-123'), 'word_auto_verify_session:bundle:abc-123');
  assert.equal(buildAutoVerifySessionDraftType('bundle/invalid?x'), 'word_auto_verify_session:bundle_invalid_x');

  assert.equal(resolveAutoVerifyRequestCount(5, 3), 3);
  assert.equal(resolveAutoVerifyRequestCount(10, 42), 10);
  assert.equal(resolveAutoVerifyRequestCount(20, 42), 20);
  assert.equal(resolveAutoVerifyRequestCount('all', 42), 42);
  assert.equal(resolveAutoVerifyRequestCount('all', 0), 0);

  assert.deepEqual(chunkArray([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunkArray([], 10), []);

  const existingWords = new Map([
    [1, { is_verified: true }],  // already verified externally -> auto confirm
    [2, { is_verified: false }], // already decided in session -> preserve decision
    [3, { is_verified: false }], // unresolved
    // id 4 deleted -> dropped from reconciled results
    [5, { is_verified: false }], // unresolved
  ]);

  const reconciled = reconcileSavedSessionResults(
    {
      results: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }, { id: 5 }],
      decisionsByWordId: { 2: 'approve' },
      currentIndex: 1, // points to id 2 (already decided) -> should jump to first unresolved (id 3, index 2)
    },
    existingWords,
  );

  assert.deepEqual(reconciled.results.map((item) => item.id), [1, 2, 3, 5]);
  assert.deepEqual(reconciled.decisionsByWordId, { 1: 'confirm', 2: 'approve' });
  assert.equal(reconciled.totalCount, 4);
  assert.equal(reconciled.unresolvedCount, 2);
  assert.equal(reconciled.currentIndex, 2);

  // When currentIndex already points to an unresolved item, preserve it
  const preservedIndex = reconcileSavedSessionResults(
    {
      results: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 5 }],
      decisionsByWordId: { 1: 'confirm', 2: 'approve' },
      currentIndex: 3, // id 5 is unresolved
    },
    existingWords,
  );
  assert.equal(preservedIndex.currentIndex, 3);
});
