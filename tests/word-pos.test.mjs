import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const {
  ALLOWED_POS_CODES,
  POS_DEFINITIONS,
  POS_SELECT_OPTIONS,
  PROMPT_POS_LIST,
  formatPosLabel,
  getPosKeyCandidates,
  normalizePosCode,
  normalizePosList,
} = loadModules()('lib/words/pos.ts');

test('exposes 13 canonical POS codes including Japanese particle, auxiliary, and expr', () => {
  assert.equal(POS_DEFINITIONS.length, 13);
  assert.equal(POS_SELECT_OPTIONS.length, 13);
  for (const required of ['noun', 'verb', 'adj', 'adv', 'particle', 'auxiliary', 'expr', 'pron', 'conj', 'interj', 'num', 'prep', 'det']) {
    assert.ok(ALLOWED_POS_CODES.has(required), `missing canonical POS code: ${required}`);
    assert.ok(PROMPT_POS_LIST.includes(`"${required}"`), `missing in PROMPT_POS_LIST: ${required}`);
  }
});

test('normalizes POS aliases and deduplicates lists', () => {
  assert.equal(normalizePosCode('part'), 'particle');
  assert.equal(normalizePosCode('aux'), 'auxiliary');
  assert.equal(normalizePosCode('expression'), 'expr');
  assert.equal(normalizePosCode('phrase'), 'expr');
  assert.equal(normalizePosCode('idiom'), 'expr');
  assert.equal(normalizePosCode('adjective'), 'adj');
  assert.equal(normalizePosCode('propn'), 'noun');
  assert.equal(normalizePosCode('article'), 'det');
  assert.equal(normalizePosCode('unknown_pos'), null);

  assert.deepEqual(
    normalizePosList(['Verb', 'part', 'particle', 'expression', 'idiom', 'invalid', 'art']),
    ['verb', 'particle', 'expr', 'det'],
  );
});

test('formats Korean and English POS labels including legacy special cases', () => {
  assert.equal(formatPosLabel('adj', 'ko'), '형용사');
  assert.equal(formatPosLabel('adj', 'en'), 'Adjective');
  assert.equal(formatPosLabel('particle', 'ko'), '조사');
  assert.equal(formatPosLabel('auxiliary', 'en'), 'Auxiliary');
  assert.equal(formatPosLabel('expr', 'ko'), '표현');
  assert.equal(formatPosLabel('expr', 'en'), 'Expression');
  assert.equal(formatPosLabel('propn', 'ko'), '고유명사');
  assert.equal(formatPosLabel('article', 'ko'), '관사');
  assert.equal(formatPosLabel('custom', 'ko'), 'custom');
});

test('getPosKeyCandidates resolves bidirectional alias lookups', () => {
  assert.ok(getPosKeyCandidates('particle').includes('part'));
  assert.ok(getPosKeyCandidates('part').includes('particle'));
  assert.ok(getPosKeyCandidates('auxiliary').includes('aux'));
  assert.ok(getPosKeyCandidates('aux').includes('auxiliary'));
  assert.ok(getPosKeyCandidates('expr').includes('expression'));
  assert.ok(getPosKeyCandidates('adjective').includes('adj'));
});
