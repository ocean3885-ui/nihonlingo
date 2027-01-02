import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const {
  DEFAULT_STAGE1_PROMPT_TEMPLATE,
  DEFAULT_STAGE2_PROMPT_TEMPLATE,
  STAGE1_PROMPT_PLACEHOLDERS,
  STAGE2_PROMPT_PLACEHOLDERS,
  buildStage1ContentPrompt,
  buildStage1PromptDraftType,
  buildStage2ProcessingPrompt,
  normalizeSpeakerGender,
  toDraftPayloadFromStage2,
  validateAndAuditStage2Items,
  validateStage1ContentResult,
} = loadModules()('lib/admin/bundle-items-pipeline.ts');

const { getVoiceForSpeakerGender } = loadModules()('lib/admin-tts-options.ts');

test('buildStage1ContentPrompt includes 6-step educational instructions and forbids Stage 2 fields', () => {
  const prompt = buildStage1ContentPrompt({
    categoryName: 'Cafe',
    format: 'conversation',
    preferredLevel: 2,
    topicHint: '알레르기 문의',
    sentenceCount: 20,
    registeredBundles: [{ title_en: 'Ordering Coffee', description_en: 'Basic order', items: ['コーヒーください。'] }],
    underusedWords: ['牛乳', '砂糖'],
    overusedWords: ['おいしい'],
  });

  assert.match(prompt, /Cafe/);
  assert.match(prompt, /알레르기 문의/);
  assert.match(prompt, /정확히 20개/);
  assert.match(prompt, /N5 초급/);
  assert.match(prompt, /牛乳, 砂糖/);
  assert.match(prompt, /핵심 어휘\(target_vocabulary\) 선정 시에만 참고하세요/);
  assert.match(prompt, /おいしい/);
  assert.match(prompt, /이번 번들의 핵심 학습 어휘로 반복 선정하지 마세요/);
  assert.match(prompt, /3단계에서 선정한 target_vocabulary를 문장 전반에 자연스럽게 녹여 활용하세요/);
  assert.match(prompt, /Ordering Coffee/);
  assert.match(prompt, /출력 JSON 스키마에 정의된 필드만 작성/);
  assert.match(prompt, /순수 사전 기본형/);
  assert.match(prompt, /gender/);
  assert.doesNotMatch(prompt, /ユキ|ケンジ/);
  assert.doesNotMatch(prompt, /reading, romaji, ruby_tokens, scramble_chunks/);
  assert.match(prompt, /conversation/);
});

test('validateStage1ContentResult normalizes standard and conversation bundles and deduplicates sentences', () => {
  const standard = validateStage1ContentResult({
    title: '카페 주문',
    title_en: 'Cafe Order',
    description: '카페에서 주문하는 표현',
    description_en: 'Expressions for ordering at a cafe',
    learning_goal: '음료를 주문할 수 있다',
    jlpt_level: 'N4',
    type: 'standard',
    target_vocabulary: ['注文', '注文', 'コーヒー'],
    review_summary: {
      naturalness_check: '자연스러움 확인',
      flow_notes: '입장→주문→결제',
      adjustments: ['정중체 통일'],
    },
    items: [
      { sentence: 'コーヒーをください。', translation: '커피 주세요.', translation_en: 'Coffee, please.' },
      { sentence: 'コーヒーをください。', translation: '중복', translation_en: 'Duplicate' },
      { sentence: 'お会計お願いします。', translation: '계산 부탁합니다.', translation_en: 'Check, please.' },
    ],
  });

  assert.equal(standard.level, 3);
  assert.equal(standard.jlpt_level, 'N4');
  assert.equal(standard.type, 'standard');
  assert.deepEqual(standard.target_vocabulary, ['注文', 'コーヒー']);
  assert.equal(standard.items.length, 2);

  assert.throws(
    () =>
      validateStage1ContentResult({
        title: '대화',
        title_en: 'Dialog',
        description: '설명',
        description_en: 'Description',
        type: 'conversation',
        items: [{ sentence: 'こんにちは。', translation: '안녕하세요.', translation_en: 'Hello.' }],
      }),
    /speakers/,
  );

  const conversation = validateStage1ContentResult({
    title: '대화',
    title_en: 'Dialog',
    description: '설명',
    description_en: 'Description',
    type: 'conversation',
    speakers: [
      { key: 'a', name: 'サクラ', role: 'guest', gender: '여성' },
      { key: 'b', name: 'ハルト', role: 'host', gender: 'male' },
    ],
    items: [
      { speaker: 'a', sentence: 'こんにちは。', translation: '안녕하세요.', translation_en: 'Hello.' },
      { sentence: 'いらっしゃいませ。', translation: '어서 오세요.', translation_en: 'Welcome.' },
    ],
  });

  assert.equal(conversation.type, 'conversation');
  assert.equal(conversation.speakers?.[0].gender, 'female');
  assert.equal(conversation.speakers?.[1].gender, 'male');
  assert.equal(conversation.items[0].speaker, 'a');
  assert.equal(conversation.items[1].speaker, 'b');

  assert.equal(normalizeSpeakerGender('female'), 'female');
  assert.equal(normalizeSpeakerGender('남성'), 'male');
  assert.equal(normalizeSpeakerGender('unknown'), undefined);

  // Gender-aware TTS voice selection picks matching gender and avoids duplicating already-used voices
  const used = new Set();
  const femaleVoice = getVoiceForSpeakerGender('google', 'neural2', 'female', used);
  assert.equal(femaleVoice, 'ja-JP-Neural2-B');
  const maleVoice1 = getVoiceForSpeakerGender('google', 'neural2', 'male', used);
  assert.equal(maleVoice1, 'ja-JP-Neural2-C');
  used.add(maleVoice1);
  const maleVoice2 = getVoiceForSpeakerGender('google', 'neural2', 'male', used);
  assert.equal(maleVoice2, 'ja-JP-Neural2-D');
});

test('buildStage2ProcessingPrompt covers Hepburn, ruby_tokens, scramble_chunks, and repair hints', () => {
  const prompt = buildStage2ProcessingPrompt({
    items: [{ index: 0, sentence: '私は朝にコーヒーを飲みます。', translation: '나는 아침에 커피를 마십니다.' }],
    repairHints: { 0: ['reading에 변환되지 않은 한자가 남아 있습니다.'] },
  });

  assert.match(prompt, /수정 헵번식/);
  assert.match(prompt, /ruby_tokens/);
  assert.match(prompt, /scramble_chunks/);
  assert.match(prompt, /index 0: reading에 변환되지 않은 한자가 남아 있습니다\./);
});

test('validateAndAuditStage2Items detects integrity errors and strips redundant non-kanji readings', () => {
  const stage1Items = [
    { sentence: '私は朝にコーヒーを飲みます。', translation: '나는 아침에 커피를 마십니다.', translation_en: 'I drink coffee in the morning.' },
    { sentence: '今日は4月1日です。', translation: '오늘은 4월 1일입니다.', translation_en: 'Today is April 1st.' },
    { sentence: '明日行きます。', translation: '내일 갑니다.', translation_en: 'I will go tomorrow.' },
  ];

  // Clean item 0 (with redundant reading on kana token は -> stripped), clean item 1 (digits + date reading), and buggy item 2
  const rawMap = new Map([
    [
      0,
      {
        reading: 'わたしはあさにこーひーをのみます。',
        romaji: 'Watashi wa asa ni kōhī o nomimasu.',
        ruby_tokens: [
          { surface: '私', reading: 'わたし' },
          { surface: 'は', reading: 'は' },
          { surface: '朝', reading: 'あさ' },
          { surface: 'にコーヒーを' },
          { surface: '飲', reading: 'の' },
          { surface: 'みます。' },
        ],
        scramble_chunks: ['私は', '朝に', 'コーヒーを', '飲みます。'],
      },
    ],
    [
      1,
      {
        reading: 'きょうはしがつついたちです。',
        romaji: 'Kyō wa shigatsu tsuitachi desu.',
        ruby_tokens: [
          { surface: '今日', reading: 'きょう' },
          { surface: 'は' },
          { surface: '4月', reading: 'しがつ' },
          { surface: '1日', reading: 'ついたち' },
          { surface: 'です。' },
        ],
        scramble_chunks: ['今日は', '4月1日', 'です。'],
      },
    ],
    [
      2,
      {
        reading: '明日いきます。', // kanji left in reading -> error
        romaji: 'Ashita 行きます。', // Japanese left in romaji -> error
        ruby_tokens: [
          { surface: '明日' }, // missing kanji reading -> error
          { surface: '行きます' }, // missing punctuation -> surface mismatch error
        ],
        scramble_chunks: ['明日行きます。'], // short sentence (length 7 <= 8) -> no single-chunk warning
      },
    ],
  ]);

  const audit = validateAndAuditStage2Items(stage1Items, rawMap);
  assert.equal(audit.items[0].ruby_tokens[1].reading, undefined);
  assert.equal(audit.items[0].romaji, 'Watashi wa asa ni kōhī o nomimasu.');
  assert.equal(audit.items[1].ruby_tokens[2].reading, 'しがつ');
  assert.equal(audit.integrity.isValid, false);
  assert.equal(audit.integrity.errorCount, 4);
  assert.equal(audit.integrity.warningCount, 0);

  // Clean pass for items 0 and 1 alone
  const cleanAudit = validateAndAuditStage2Items([stage1Items[0], stage1Items[1]], rawMap);
  assert.equal(cleanAudit.integrity.isValid, true);
  assert.equal(cleanAudit.integrity.errorCount, 0);

  // Unconverted katakana, digits, and ruby<->reading mismatch are detected
  const strictMap = new Map([
    [
      0,
      {
        reading: 'わたしはあさにコーヒーをのみます。', // katakana left in reading
        romaji: 'Watashi wa asa ni kōhī o nomimasu.',
        ruby_tokens: [
          { surface: '私', reading: 'わたし' },
          { surface: 'は' },
          { surface: '朝', reading: 'あさ' },
          { surface: 'にコーヒーを' },
          { surface: '飲', reading: 'の' },
          { surface: 'みます。' },
        ],
        scramble_chunks: ['私は', '朝に', 'コーヒーを', '飲みます。'],
      },
    ],
    [
      1,
      {
        reading: 'きょうは4がつついたちです。', // digit left in reading
        romaji: 'Kyō wa shigatsu tsuitachi desu.',
        ruby_tokens: [
          { surface: '今日', reading: 'きょう' },
          { surface: 'は' },
          { surface: '4月', reading: 'しがつ' },
          { surface: '1日', reading: 'ついたち' },
          { surface: 'です。' },
        ],
        scramble_chunks: ['今日は', '4月1日', 'です。'],
      },
    ],
  ]);
  const strictAudit = validateAndAuditStage2Items([stage1Items[0], stage1Items[1]], strictMap);
  assert.equal(strictAudit.integrity.isValid, false);
  assert.ok(strictAudit.integrity.issues.some((i) => /가타카나/.test(i.message)));
  assert.ok(strictAudit.integrity.issues.some((i) => /숫자/.test(i.message)));
  assert.ok(strictAudit.integrity.issues.some((i) => /읽기 조합/.test(i.message)));

  // Pure digit token reading is preserved
  const digitAudit = validateAndAuditStage2Items(
    [{ sentence: '3人います。', translation: '3명 있습니다.', translation_en: 'There are 3 people.' }],
    new Map([
      [
        0,
        {
          reading: 'さんにんいます。',
          romaji: 'San-nin imasu.',
          ruby_tokens: [
            { surface: '3', reading: 'さん' },
            { surface: '人', reading: 'にん' },
            { surface: 'います。' },
          ],
          scramble_chunks: ['3人', 'います。'],
        },
      ],
    ]),
  );
  assert.equal(digitAudit.items[0].ruby_tokens[0].reading, 'さん');
  assert.equal(digitAudit.integrity.isValid, true);

  const payload = toDraftPayloadFromStage2({
    title: '아침',
    title_en: 'Morning',
    description: '설명',
    description_en: 'Description',
    level: 2,
    items: cleanAudit.items,
    integrity: cleanAudit.integrity,
  });

  assert.equal(payload.level, 2);
  assert.equal(payload.items[0].reading, 'わたしはあさにこーひーをのみます。');
  assert.equal(payload.items[0].romaji, 'Watashi wa asa ni kōhī o nomimasu.');
  assert.equal(payload.items[0].scramble_chunks.length, 4);
});

test('Stage 1 and Stage 2 prompt templates expose placeholders and safely apply custom templates', () => {
  for (const { token } of STAGE1_PROMPT_PLACEHOLDERS) {
    assert.ok(
      DEFAULT_STAGE1_PROMPT_TEMPLATE.includes(token),
      `missing Stage 1 placeholder ${token}`,
    );
  }
  for (const { token } of STAGE2_PROMPT_PLACEHOLDERS) {
    assert.ok(
      DEFAULT_STAGE2_PROMPT_TEMPLATE.includes(token),
      `missing Stage 2 placeholder ${token}`,
    );
  }

  assert.equal(buildStage1PromptDraftType('cat-123'), 'bundle_stage1_prompt:cat-123');
  assert.equal(buildStage1PromptDraftType('cat/a?b'), 'bundle_stage1_prompt:cat_a_b');

  // Safe replacement with $& / $1 characters and missing EXISTING_CONTEXT fallback
  const renderedStage1 = buildStage1ContentPrompt({
    categoryName: 'Cafe $&',
    sentenceCount: 15,
    registeredBundles: [{ title_en: 'Existing Title', description_en: 'desc', items: ['コーヒーです。'] }],
    underusedWords: ['牛乳'],
    customTemplate: 'CUSTOM {{CATEGORY_NAME}} ({{SENTENCE_COUNT}}) {{VOCAB_SECTION}}',
  });
  assert.ok(renderedStage1.includes('Cafe $&'));
  assert.ok(renderedStage1.includes('(15)'));
  assert.ok(renderedStage1.includes('牛乳'));
  assert.ok(renderedStage1.includes('Existing Title'));

  // Missing ITEMS_JSON and REPAIR_HINTS_SECTION fallbacks
  const renderedStage2 = buildStage2ProcessingPrompt({
    items: [{ index: 0, sentence: '$100ください。' }],
    repairHints: { 0: ['오류 수정 필요'] },
    customTemplate: 'STAGE2 CUSTOM TEMPLATE',
  });
  assert.match(renderedStage2, /STAGE2 CUSTOM TEMPLATE/);
  assert.ok(renderedStage2.includes('$100ください。'));
  assert.ok(renderedStage2.includes('오류 수정 필요'));
});
