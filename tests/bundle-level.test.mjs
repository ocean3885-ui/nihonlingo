import assert from 'node:assert/strict';
import test from 'node:test';
import { loadModules } from './helpers/load-module.mjs';

const { bundleLevelOptions, getBundleLevelDisplay } = loadModules()('lib/bundle-level.ts');

test('exposes the 6 JLPT bundle level options', () => {
  assert.equal(bundleLevelOptions.length, 6);
  assert.deepEqual(
    bundleLevelOptions.map((item) => item.code),
    ['Beginner', 'N5', 'N4', 'N3', 'N2', 'N1'],
  );
});

test('formats JLPT bundle levels in Korean and English', () => {
  assert.deepEqual(getBundleLevelDisplay(1, 'ko'), {
    value: 1,
    code: 'Beginner',
    label: '입문',
    shortLabel: '입문',
  });
  assert.deepEqual(getBundleLevelDisplay(2, 'ko'), {
    value: 2,
    code: 'N5',
    label: 'N5 초급',
    shortLabel: 'N5',
  });
  assert.deepEqual(getBundleLevelDisplay(6, 'en'), {
    value: 6,
    code: 'N1',
    label: 'N1 Advanced',
    shortLabel: 'N1',
  });
  assert.deepEqual(getBundleLevelDisplay(99, 'ko'), {
    value: 99,
    code: 'Level 99',
    label: '미정 레벨 99',
    shortLabel: 'Level 99',
  });
  assert.deepEqual(getBundleLevelDisplay(99, 'en'), {
    value: 99,
    code: 'Level 99',
    label: 'Unknown level 99',
    shortLabel: 'Level 99',
  });
});
