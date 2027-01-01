import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const load = loadModules();
const jp = load('lib/japanese/text.ts');
const scramble = load('lib/practice/scramble.ts');
const interactive = load('lib/practice/interactive-sentence.ts');
const spelling = load('components/practice/SpellingScrambleQuestion.tsx');

test('splits Japanese kana words into yoon-aware spelling tiles', () => {
  assert.deepEqual(jp.splitJapaneseSpellingTiles('たべる'), ['た', 'べ', 'る']);
  assert.deepEqual(jp.splitJapaneseSpellingTiles('りょこう'), ['りょ', 'こ', 'う']);
  assert.deepEqual(jp.splitJapaneseSpellingTiles('でんしゃ'), ['で', 'ん', 'しゃ']);
  assert.deepEqual(jp.splitJapaneseSpellingTiles('がっこう'), ['が', 'っ', 'こ', 'う']);
  assert.deepEqual(jp.splitJapaneseSpellingTiles('パーティー'), ['パ', 'ー', 'ティ', 'ー']);
});

test('handles Japanese spelling prefill, hints, answers, and script-matched distractors', () => {
  assert.equal(spelling.getPrefilledPrefix('りょこう'), 'りょ');
  assert.deepEqual(spelling.getSpellingHint('りょこう'), { firstLetter: 'りょ', letterCount: 3 });
  assert.deepEqual(spelling.splitWordHybrid('りょこう', { prefillFirstLetter: true }), ['こ', 'う']);
  assert.equal(spelling.buildPrefilledSpellingAnswer('りょこう', ['こ', 'う']), 'りょこう');

  assert.deepEqual(spelling.splitWordHybrid('たべる', { prefillFirstLetter: true }), ['べ', 'る']);
  assert.equal(spelling.buildPrefilledSpellingAnswer('たべる', ['べ', 'る']), 'たべる');

  const hiraganaDistractors = spelling.generateSpellingDistractors(['べ', 'る'], 'ja');
  assert.equal(hiraganaDistractors.length, 3);
  assert.ok(hiraganaDistractors.every((tile) => /[\u3040-\u309F]/.test(tile) && !['べ', 'る'].includes(tile)));

  const katakanaDistractors = spelling.generateSpellingDistractors(['コ', 'ー', 'ヒ'], 'ja');
  assert.equal(katakanaDistractors.length, 3);
  assert.ok(katakanaDistractors.every((tile) => /[\u30A0-\u30FF]/.test(tile) && !['コ', 'ー', 'ヒ'].includes(tile)));
});

test('segments Japanese scramble sentences with stored chunks and Intl.Segmenter fallback', () => {
  const stored = scramble.buildScrambleQuestion('私は朝にコーヒーを飲みます。', 3, ['私は', '朝に', 'コーヒーを', '飲みます。']);
  assert.deepEqual(
    stored.tokens.map((t) => t.text),
    ['私は', '朝に', 'コーヒーを', '飲みます'],
  );
  assert.equal(scramble.isScrambleAnswerCorrect(stored, stored.selectableTokens), true);

  const fallbackSentence = '私は毎日日本語を勉強します。';
  assert.equal(scramble.isScrambleEligibleSentence(fallbackSentence), true);
  const fallbackQuestion = scramble.buildScrambleQuestion(fallbackSentence, 3);
  assert.ok(fallbackQuestion.tokens.length >= 2);
  assert.equal(scramble.isScrambleAnswerCorrect(fallbackQuestion, fallbackQuestion.selectableTokens), true);

  const grouped = scramble.buildScrambleQuestion('今日は友達と東京のカフェでコーヒーを飲みました。', 0, ['今日は', '友達と', '東京の', 'カフェで', 'コーヒーを', '飲みました']);
  assert.equal(grouped.fixedTokens.length, 1);
  assert.equal(grouped.tokens.some((t) => t.text.includes(' ')), false);
});

test('matches interactive words inside spaceless Japanese sentences', () => {
  const sentence = '私は朝にコーヒーを飲みます。';
  const mapped = interactive.extractSentenceMappedWords(1, [
    { word_id: 10, used_as: 'コーヒー', words: { id: 10, word: 'コーヒー', reading: 'コーヒー', meaning_ko: { noun: ['커피'] }, pos: ['noun'] } },
    { word_id: 20, used_as: '飲みます', words: { id: 20, word: '飲む', reading: 'のむ', romaji: 'nomu', jlpt_level: 'N5', meaning_ko: { verb: ['마시다'] }, pos: ['verb'] } },
  ]);

  const { segments, unmatchedWords } = interactive.tokenizeInteractiveSentence(sentence, mapped);
  assert.equal(unmatchedWords.length, 0);
  const matchedTexts = segments.filter((s) => s.type === 'word').map((s) => s.text);
  assert.deepEqual(matchedTexts, ['コーヒー', '飲みます']);
  assert.equal(segments.find((s) => s.type === 'word' && s.text === '飲みます')?.mapping.reading, 'のむ');
  assert.equal(segments.find((s) => s.type === 'word' && s.text === '飲みます')?.mapping.jlpt_level, 'N5');
});

test('extracts Japanese conjugation rows and ignores legacy Spanish objects', () => {
  const jpResult = jp.extractJapaneseConjugationRows(
    { group: 'ichidan', dictionary: '食べる', polite: '食べます', te: '食べて', past: '食べた' },
    'ko',
  );
  assert.equal(jpResult.groupLabel, '1단 동사 (る동사)');
  assert.deepEqual(
    jpResult.rows.map((r) => [r.key, r.value]),
    [
      ['dictionary', '食べる'],
      ['polite', '食べます'],
      ['te', '食べて'],
      ['past', '食べた'],
    ],
  );

  const esResult = jp.extractJapaneseConjugationRows(
    { pres: { yo: 'hablo', tu: 'hablas' }, pret: { yo: 'hable' } },
    'ko',
  );
  assert.deepEqual(esResult, { groupLabel: null, rows: [] });
});
