import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './helpers/load-module.mjs';

const load = loadModules();
const {
  isValidWordCandidate,
  filterExcludedCandidates,
  toWordJsonEntry,
  normalizeWordKey,
  normalizeWordText,
} = load('lib/admin/bundle-word-data.ts');

test('accepts Japanese lexical candidates including loanwords and iteration marks', () => {
  for (const word of ['コーヒー', '食べる', '会議', 'お願いします', '日々', 'Tシャツ', 'Wi-Fi', 'SNS']) {
    assert.equal(isValidWordCandidate(word, 'ja'), true, `expected valid Japanese candidate: ${word}`);
  }

  for (const invalid of ['', '   ', '123', '。', '？', '「」', 'コーヒー。']) {
    assert.equal(isValidWordCandidate(invalid, 'ja'), false, `expected invalid Japanese candidate: ${invalid}`);
  }
});

test('filters Japanese particles, auxiliaries, punctuation, and unambiguous speaker names', () => {
  const result = {
    index: 0,
    words: [
      { surface: 'コーヒー', lemma: 'コーヒー', pos: ['noun'] },
      { surface: 'を', lemma: 'を', pos: ['det'] },
      { surface: '食べます', lemma: '食べる', pos: ['verb'] },
      { surface: '会議', lemma: '会議', pos: ['noun'] },
      { surface: 'お願いします', lemma: 'お願いします', pos: ['interj'] },
      { surface: '日々', lemma: '日々', pos: ['noun'] },
      { surface: 'Tシャツ', lemma: 'Tシャツ', pos: ['noun'] },
      { surface: 'Wi-Fi', lemma: 'Wi-Fi', pos: ['noun'] },
      { surface: 'ケンジ', lemma: 'ケンジ', pos: ['noun'] },
      { surface: 'です', lemma: 'です', pos: ['verb'] },
      { surface: 'ます', lemma: 'ます', pos: ['verb'] },
      { surface: '。', lemma: '。' },
      { surface: '？', lemma: '？' },
    ],
    excludedWords: ['は'],
  };

  const filtered = filterExcludedCandidates(result, 'ケンジはコーヒーを食べます。', 'ja');
  assert.deepEqual(
    filtered.words.map((w) => w.lemma),
    ['コーヒー', '食べる', '会議', 'お願いします', '日々', 'Tシャツ', 'Wi-Fi'],
  );
  assert.ok(filtered.excludedWords.includes('は'));
  assert.ok(filtered.excludedWords.includes('を'));
  assert.ok(filtered.excludedWords.includes('です'));
  assert.ok(filtered.excludedWords.includes('ます'));
  assert.ok(filtered.excludedWords.includes('ケンジ'));
  assert.ok(filtered.excludedWords.includes('。'));
  assert.ok(filtered.excludedWords.includes('？'));
});

test('toWordJsonEntry preserves Japanese metadata fields and normalizes invalid JLPT levels', () => {
  const entry = toWordJsonEntry(
    {
      word: ' 食べる ',
      reading: ' たべる ',
      romaji: ' TABERU ',
      jlpt_level: 'n5',
      kanji_info: { 食: { meaning_ko: '먹을 식', meaning_en: 'eat', onyomi: 'ショク', kunyomi: 'た.べる' } },
      pos: ['Verb'],
      meaning_ko: { verb: '먹다, 식사하다' },
      meaning_en: { verb: ['to eat'] },
      conjugations: {
        group: 'ICHIDAN',
        dictionary: '食べる',
        polite: '食べます',
        te: '食べて',
      },
    },
    '食べる',
  );

  assert.equal(entry.word, '食べる');
  assert.equal(entry.reading, 'たべる');
  assert.equal(entry.romaji, 'taberu');
  assert.equal(entry.jlpt_level, 'N5');
  assert.deepEqual(entry.kanji_info, {
    食: { meaning_ko: '먹을 식', meaning_en: 'eat', onyomi: 'ショク', kunyomi: 'た.べる' },
  });
  assert.equal(entry.difficulty, 2);
  assert.deepEqual(entry.pos, ['verb']);
  assert.deepEqual(entry.meaning_ko, { verb: ['먹다', '식사하다'] });
  assert.deepEqual(entry.meaning_en, { verb: ['to eat'] });
  assert.deepEqual(entry.conjugations, {
    group: 'ichidan',
    dictionary: '食べる',
    polite: '食べます',
    te: '食べて',
  });

  const invalidEntry = toWordJsonEntry({ word: 'テスト', jlpt_level: 'A1', kanji_info: [] }, 'テスト');
  assert.equal(invalidEntry.jlpt_level, null);
  assert.deepEqual(invalidEntry.kanji_info, {});
  assert.equal(invalidEntry.reading, null);
  assert.equal(invalidEntry.romaji, null);
  assert.equal(invalidEntry.difficulty, undefined);
  assert.deepEqual(invalidEntry.conjugations, {});
});

test('retains legacy Spanish exclusion rules and preserves mixed-case loanword text', () => {
  const result = {
    index: 0,
    words: [
      { surface: 'yo', lemma: 'yo', pos: ['pron'] },
      { surface: 'Carlos', lemma: 'Carlos', pos: ['noun'] },
      { surface: 'café', lemma: 'café', pos: ['noun'] },
    ],
    excludedWords: [],
  };

  const filtered = filterExcludedCandidates(result, 'Hola, yo soy Carlos en el café.', 'es');
  assert.deepEqual(filtered.words.map((w) => w.lemma), ['café']);
  assert.ok(filtered.excludedWords.includes('yo'));
  assert.ok(filtered.excludedWords.includes('Carlos'));

  assert.equal(normalizeWordText('  Wi-Fi  '), 'Wi-Fi');
  assert.equal(normalizeWordKey('  Wi-Fi  '), 'wi-fi');
});
