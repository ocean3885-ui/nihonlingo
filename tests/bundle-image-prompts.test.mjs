import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModules } from './helpers/load-module.mjs';

const load = loadModules();
const {
  buildBundleImagePrompt,
  buildSceneGroupImagePrompt,
  parseSceneGroupsJson,
  createBalancedSceneGroups,
  BUNDLE_IMAGE_STYLE_OPTIONS,
} = load('lib/admin/bundle-image-prompts.ts');

const tenSentences = Array.from({ length: 10 }, (_, idx) => ({
  sentence: `テストの文${idx + 1}です。`,
  translation: `테스트 문장 ${idx + 1}입니다.`,
}));

test('includes all sentences and strips generic stock-desk trigger words from image prompts', () => {
  for (const target of ['thumbnail', 'player', 'library']) {
    const prompt = buildBundleImagePrompt(target, {
      title: '도쿄 지하철 출근길',
      titleEn: 'Tokyo Morning Commute',
      description: '붐비는 출근 시간 지하철 플랫폼과 개찰구',
      categoryName: '일상 회화',
      level: 2,
      sentences: tenSentences,
    });

    assert.match(prompt, /1\. テストの文1です。 — 테스트 문장 1입니다\./);
    assert.match(prompt, /10\. テストの文10です。 — 테스트 문장 10입니다\./);
    assert.match(prompt, /NEVER depict a study desk/i);
    assert.match(prompt, /STRICTLY NO text/);
    assert.doesNotMatch(prompt, /undefined/);
  }

  for (const target of ['thumbnail', 'player']) {
    const prompt = buildBundleImagePrompt(target, {
      title: '도쿄 지하철 출근길',
      sentences: tenSentences,
    });
    assert.doesNotMatch(prompt, /language learning/i);
    assert.doesNotMatch(prompt, /kinfolk/i);
    assert.doesNotMatch(prompt, /terracotta/i);
    assert.doesNotMatch(prompt, /NihonLingo/i);
  }

  const libraryPrompt = buildBundleImagePrompt('library', {
    title: '도쿄 지하철 출근길',
    sentences: tenSentences,
  });
  assert.match(libraryPrompt, /"scenes"/);
  assert.match(libraryPrompt, /"sentence_numbers"/);
  assert.match(libraryPrompt, /"image_prompt"/);
});

test('supports all three Japanese visual style presets distinctly', () => {
  assert.equal(BUNDLE_IMAGE_STYLE_OPTIONS.length, 3);

  const filmPrompt = buildBundleImagePrompt('thumbnail', {
    title: '비 오는 교토 골목',
    style: 'japanese-film',
    sentences: [{ sentence: '傘を忘れました。', translation: '우산을 깜빡했어요.' }],
  });
  const illusPrompt = buildBundleImagePrompt('thumbnail', {
    title: '비 오는 교토 골목',
    style: 'warm-illustration',
    sentences: [{ sentence: '傘を忘れました。', translation: '우산을 깜빡했어요.' }],
  });
  const animePrompt = buildBundleImagePrompt('thumbnail', {
    title: '비 오는 교토 골목',
    style: 'anime-slice-of-life',
    sentences: [{ sentence: '傘を忘れました。', translation: '우산을 깜빡했어요.' }],
  });

  assert.match(filmPrompt, /35mm film/i);
  assert.match(illusPrompt, /gouache and watercolor/i);
  assert.match(animePrompt, /slice-of-life anime movie frame/i);
});

test('builds player prompt including conversation speaker context', () => {
  const prompt = buildBundleImagePrompt('player', {
    title: '친구와의 대화',
    level: 3,
    isConversation: true,
    speakers: [
      { name: 'ユキ', role: 'guest' },
      { name: 'ケンジ', role: 'host' },
    ],
    sentences: [
      { sentence: '今ちょっと時間ある？', translation: '지금 잠깐 시간 있어?' },
    ],
  });

  assert.match(prompt, /16:9/);
  assert.match(prompt, /ユキ \(guest\), ケンジ \(host\)/);
  assert.doesNotMatch(prompt, /language learning/i);
});

test('parseSceneGroupsJson handles fenced JSON, deduplicates overlaps, reports unassigned, and validates errors', () => {
  const raw = [
    '```json',
    JSON.stringify({
      scenes: [
        { title: '카페 입장', sentence_numbers: [1, 2], image_prompt: 'Entering a Tokyo cafe.' },
        { title: '주문하기', sentence_numbers: [2, 3, 99], image_prompt: 'Ordering coffee at counter.' },
      ],
    }),
    '```',
  ].join('\n');

  const parsed = parseSceneGroupsJson(raw, 4);
  assert.equal(parsed.groups.length, 2);
  assert.deepEqual(parsed.groups[0].sentenceIndexes, [0, 1]);
  assert.deepEqual(parsed.groups[1].sentenceIndexes, [2]);
  assert.equal(parsed.groups[0].imagePrompt, 'Entering a Tokyo cafe.');
  assert.deepEqual(parsed.unassignedNumbers, [4]);

  assert.throws(() => parseSceneGroupsJson('not json', 4));
  assert.throws(() => parseSceneGroupsJson('{"scenes":[]}', 4));
});

test('createBalancedSceneGroups splits evenly without leaving a single-sentence orphan group', () => {
  const groups = createBalancedSceneGroups(tenSentences, 3);
  assert.equal(groups.length, 3);
  assert.deepEqual(
    groups.map((g) => g.sentenceIndexes.length),
    [3, 3, 4],
  );
  assert.deepEqual(
    groups.flatMap((g) => g.sentenceIndexes),
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  );
});

test('buildSceneGroupImagePrompt builds a vivid scene-first 16:9 prompt without meta trigger words', () => {
  const prompt = buildSceneGroupImagePrompt(
    {
      title: '카페 주문',
      sentenceIndexes: [0, 1],
      imagePrompt: 'Barista pouring iced coffee across a bustling Shibuya counter.',
    },
    {
      title: '카페 회화',
      style: 'anime-slice-of-life',
      sentences: [
        { sentence: 'コーヒーを一つお願いします。', translation: '커피 한 잔 부탁드립니다.' },
        { sentence: '店内でお召し上がりですか。', translation: '매장에서 드시나요?' },
        { sentence: '持ち帰りでお願いします。', translation: '포장으로 부탁드립니다.' },
      ],
    },
  );

  assert.match(prompt, /카페 주문/);
  assert.match(prompt, /Barista pouring iced coffee/);
  assert.match(prompt, /slice-of-life anime movie frame/i);
  assert.match(prompt, /1\. コーヒーを一つお願いします。/);
  assert.match(prompt, /2\. 店内でお召し上がりですか。/);
  assert.doesNotMatch(prompt, /3\. 持ち帰りでお願いします。/);
  assert.doesNotMatch(prompt, /language learning|kinfolk|terracotta|NihonLingo/i);
  assert.match(prompt, /STRICTLY NO text/);
});
