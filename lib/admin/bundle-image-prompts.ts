export type BundleImagePromptTarget = 'thumbnail' | 'player' | 'library';

export type BundleImageStyle = 'japanese-film' | 'warm-illustration' | 'anime-slice-of-life';

export interface BundleImageStyleOption {
  id: BundleImageStyle;
  label: string;
  description: string;
  promptLines: string[];
}

export const BUNDLE_IMAGE_STYLE_OPTIONS: BundleImageStyleOption[] = [
  {
    id: 'japanese-film',
    label: '일본 영화 필름 (추천)',
    description: '35mm 필름 색감의 자연스러운 일본 인디 영화 스틸컷 실사',
    promptLines: [
      '- Style: Authentic contemporary Japanese indie film still captured on 35mm film.',
      '- Color & Lighting: Natural Fujifilm/Portra color science, subtle organic grain, real ambient daylight or practical interior lights matching the time of day.',
      '- Texture & Mood: Lived-in authentic Japanese details, candid human moments caught mid-action (never stiffly posed stock photography).',
    ],
  },
  {
    id: 'warm-illustration',
    label: '일본 감성 일러스트',
    description: '과슈·수채 질감과 섬세한 펜선이 돋보이는 따뜻한 에디토리얼 일러스트',
    promptLines: [
      '- Style: Contemporary Japanese editorial illustration with warm gouache and watercolor texture and delicate fine ink linework.',
      '- Color & Lighting: Harmonious natural palette matching the exact time and place of the story, soft painterly shadows, rich tactile grain.',
      '- Character & Mood: Expressive everyday characters caught mid-action inside a richly detailed Japanese environment.',
    ],
  },
  {
    id: 'anime-slice-of-life',
    label: '일본 애니 스틸컷',
    description: '빛 표현과 일상 배경 디테일이 살아있는 극장판 일상 애니 장면',
    promptLines: [
      '- Style: Theatrical modern Japanese slice-of-life anime movie frame with crisp cel shading and lush painted backgrounds.',
      '- Color & Lighting: Luminous natural daylight, atmospheric sky/window reflections, cinematic depth of field.',
      '- Character & Mood: Expressive characters mid-conversation or mid-action surrounded by authentic everyday Japanese props and scenery.',
    ],
  },
];

export const DEFAULT_BUNDLE_IMAGE_STYLE: BundleImageStyle = 'japanese-film';

export function getBundleImageStyleOption(style?: BundleImageStyle | string | null): BundleImageStyleOption {
  return (
    BUNDLE_IMAGE_STYLE_OPTIONS.find((option) => option.id === style) ??
    BUNDLE_IMAGE_STYLE_OPTIONS[0]
  );
}

export interface BundleImagePromptInput {
  title?: string;
  titleEn?: string;
  description?: string;
  descriptionEn?: string;
  categoryName?: string;
  level?: number;
  style?: BundleImageStyle;
  isConversation?: boolean;
  speakers?: Array<{ name?: string | null; role?: string | null }>;
  sentences: Array<{
    sentence: string;
    translation?: string;
    translation_en?: string;
  }>;
}

export interface BundleImageSceneGroup {
  id: string;
  title: string;
  sentenceIndexes: number[];
  imagePrompt?: string;
  imageIndex: number | null;
}

const ANTI_STOCK_RULES = [
  '- NEVER depict a study desk, blank notebook, pencil, textbook, flashcards, stationery flatlay, or an empty generic living room unless the sentences explicitly take place at a study desk.',
  '- STRICTLY NO text, NO kanji/hiragana/katakana/English letters, NO readable signs or menus, NO logos, NO watermarks, NO speech bubbles, NO UI overlays.',
].join('\n');

function formatSpeakerLine(speakers?: Array<{ name?: string | null; role?: string | null }>) {
  if (!Array.isArray(speakers) || speakers.length === 0) return null;
  const formatted = speakers
    .map((speaker) => {
      const name = String(speaker?.name || '').trim();
      const role = String(speaker?.role || '').trim();
      if (!name && !role) return '';
      return role ? `${name || 'speaker'} (${role})` : name;
    })
    .filter(Boolean);
  return formatted.length > 0 ? formatted.join(', ') : null;
}

function buildStoryContextLines(input: BundleImagePromptInput): string[] {
  const lines: string[] = [];
  const title = String(input.title || '').trim();
  const titleEn = String(input.titleEn || '').trim();
  const description = String(input.description || '').trim();
  const descriptionEn = String(input.descriptionEn || '').trim();
  const categoryName = String(input.categoryName || '').trim();

  if (title || titleEn) {
    lines.push(`- Theme / Title: ${[title, titleEn].filter(Boolean).join(' / ')}`);
  }
  if (categoryName) {
    lines.push(`- Situation Category: ${categoryName}`);
  }
  if (description || descriptionEn) {
    lines.push(`- Story Summary: ${description || descriptionEn}`);
  }
  if (input.isConversation) {
    const speakerText = formatSpeakerLine(input.speakers);
    lines.push(
      speakerText
        ? `- Characters: ${speakerText}`
        : '- Characters: Natural everyday interaction between people in Japan',
    );
  }
  return lines;
}

function formatNumberedSentences(
  sentences: BundleImagePromptInput['sentences'],
): string {
  const numbered = (Array.isArray(sentences) ? sentences : [])
    .map((item, idx) => ({ item, number: idx + 1 }))
    .filter(({ item }) => String(item?.sentence || '').trim());

  if (numbered.length === 0) {
    return '1. An authentic everyday moment in modern Japan';
  }

  return numbered
    .map(({ item, number }) => {
      const meaning = String(item.translation || item.translation_en || '').trim();
      return meaning
        ? `${number}. ${item.sentence.trim()} — ${meaning}`
        : `${number}. ${item.sentence.trim()}`;
    })
    .join('\n');
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```json')) {
    return trimmed.slice(7, trimmed.endsWith('```') ? -3 : undefined).trim();
  }
  if (trimmed.startsWith('```')) {
    return trimmed.slice(3, trimmed.endsWith('```') ? -3 : undefined).trim();
  }
  return trimmed;
}

export function buildBundleImagePrompt(
  target: BundleImagePromptTarget,
  input: BundleImagePromptInput,
): string {
  const styleOption = getBundleImageStyleOption(input.style);
  const contextLines = buildStoryContextLines(input);
  const sentenceBlock = formatNumberedSentences(input.sentences);
  const totalCount = (Array.isArray(input.sentences) ? input.sentences : []).filter((item) =>
    String(item?.sentence || '').trim(),
  ).length;

  if (target === 'thumbnail') {
    return [
      'Read the situation and all dialogue/story lines below, identify the SINGLE most vivid, recognizable real-life moment taking place in Japan (exact location, characters, body language, action, and concrete props taken directly from the lines), and immediately generate ONE 16:9 image of that exact moment.',
      '',
      '### Story Context',
      ...contextLines,
      '',
      `### All Dialogue / Story Lines (${totalCount})`,
      sentenceBlock,
      '',
      '### Camera & Composition',
      '- Aspect ratio: 16:9 landscape.',
      '- Medium or medium-close cinematic shot focusing tightly on the key person, action, and concrete objects described in the lines above so the story is unmistakable even as a small card thumbnail.',
      '- Show the real Japanese place where this happens (e.g., street, train platform, cafe counter, izakaya, office, park, apartment kitchen — matching the lines exactly).',
      '',
      '### Visual Style',
      ...styleOption.promptLines,
      '',
      '### Strict Rules',
      ANTI_STOCK_RULES,
    ].join('\n');
  }

  if (target === 'player') {
    return [
      'Read the situation and all dialogue/story lines below, identify the real-life Japanese setting where this story unfolds, and immediately generate ONE 16:9 wide cinematic scene capturing the authentic location, lighting, and atmosphere with subtle human presence or lived-in props directly reflecting the lines.',
      '',
      '### Story Context',
      ...contextLines,
      '',
      `### All Dialogue / Story Lines (${totalCount})`,
      sentenceBlock,
      '',
      '### Camera & Composition',
      '- Aspect ratio: 16:9 landscape.',
      '- Slightly wide 35mm cinematic establishing shot showing the authentic environment from the lines above (natural depth, alive with story-specific details — never a sterile empty room).',
      '- Keep the visual mood cohesive with the time of day and emotional tone of the conversation.',
      '',
      '### Visual Style',
      ...styleOption.promptLines,
      '',
      '### Strict Rules',
      ANTI_STOCK_RULES,
    ].join('\n');
  }

  return [
    'You are a film/visual storyboard director.',
    `Analyze all ${totalCount} lines below and group them into 3 to 6 vivid visual scenes so every line belongs to exactly one scene group.`,
    'Keep consecutive or thematically connected lines together when they share the same location, moment, or action.',
    '',
    '### Story Context',
    ...contextLines,
    '',
    `### All Lines (1..${totalCount})`,
    sentenceBlock,
    '',
    '### Output Format (Return JSON only — no markdown explanation)',
    '{',
    '  "scenes": [',
    '    {',
    '      "title": "장면 제목 (한국어, 구체적 장소/행동)",',
    '      "sentence_numbers": [1, 2, 3],',
    '      "image_prompt": "Concrete 16:9 English visual direction specifying exact Japanese setting, character appearance/pose/expression, specific action, tangible props taken directly from these lines, camera shot/angle, time-of-day lighting, and NO text."',
    '    }',
    '  ]',
    '}',
    '',
    '### Grouping & Visual Style Rules',
    `- Every line number from 1 to ${totalCount} must appear in exactly one scene (no duplicates, no omissions).`,
    '- Each `image_prompt` MUST depict the concrete action and props from its assigned lines — keep character appearances, wardrobe, lighting, and color tone consistent across the whole sequence.',
    ...styleOption.promptLines,
    ANTI_STOCK_RULES,
  ].join('\n');
}

export function buildSceneGroupImagePrompt(
  group: Pick<BundleImageSceneGroup, 'title' | 'sentenceIndexes' | 'imagePrompt'>,
  input: BundleImagePromptInput,
): string {
  const styleOption = getBundleImageStyleOption(input.style);
  const contextLines = buildStoryContextLines(input);
  const allSentences = Array.isArray(input.sentences) ? input.sentences : [];
  const selectedSentences = group.sentenceIndexes
    .filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < allSentences.length)
    .map((idx) => {
      const item = allSentences[idx];
      const meaning = String(item?.translation || item?.translation_en || '').trim();
      return meaning
        ? `${idx + 1}. ${String(item?.sentence || '').trim()} — ${meaning}`
        : `${idx + 1}. ${String(item?.sentence || '').trim()}`;
    });

  const parts = [
    `Generate ONE vivid 16:9 scene image depicting the exact moment "${group.title || 'Scene'}" in modern Japan.`,
    '',
    '### Story Context',
    ...contextLines,
  ];

  if (group.imagePrompt?.trim()) {
    parts.push('', '### Exact Scene Direction', group.imagePrompt.trim());
  }

  parts.push(
    '',
    '### Specific Moment / Lines to Visualize',
    selectedSentences.length > 0 ? selectedSentences.join('\n') : '(No lines assigned yet)',
    '',
    '### Camera & Composition',
    '- Aspect ratio: 16:9 landscape.',
    '- Show the concrete action, character expressions, props, and authentic Japanese location directly from the lines above.',
    '',
    '### Visual Style',
    ...styleOption.promptLines,
    '',
    '### Strict Rules',
    ANTI_STOCK_RULES,
  );

  return parts.join('\n');
}

export function parseSceneGroupsJson(
  rawJson: string,
  totalSentenceCount: number,
): { groups: BundleImageSceneGroup[]; unassignedNumbers: number[] } {
  const cleaned = stripJsonCodeFence(rawJson);
  if (!cleaned) {
    throw new Error('장면 묶음 JSON을 입력해주세요.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error('올바른 JSON 형식이 아닙니다. AI가 반환한 scenes JSON을 그대로 붙여넣어 주세요.');
  }

  const rawScenes = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { scenes?: unknown }).scenes)
      ? (parsed as { scenes: unknown[] }).scenes
      : null;

  if (!rawScenes) {
    throw new Error('JSON에 "scenes" 배열이 필요합니다.');
  }

  const assigned = new Set<number>();
  const groups: BundleImageSceneGroup[] = [];

  for (let i = 0; i < rawScenes.length; i++) {
    const row = rawScenes[i];
    if (!row || typeof row !== 'object') continue;
    const record = row as Record<string, unknown>;
    const rawNumbers = Array.isArray(record.sentence_numbers)
      ? record.sentence_numbers
      : Array.isArray(record.sentenceNumbers)
        ? record.sentenceNumbers
        : [];

    const sentenceIndexes = Array.from(
      new Set(
        rawNumbers
          .map((value) => Number(value))
          .filter(
            (num) =>
              Number.isInteger(num) &&
              num >= 1 &&
              num <= totalSentenceCount &&
              !assigned.has(num - 1),
          )
          .map((num) => num - 1),
      ),
    ).sort((a, b) => a - b);

    if (sentenceIndexes.length === 0) continue;

    for (const idx of sentenceIndexes) {
      assigned.add(idx);
    }

    const title = String(record.title || '').trim() || `장면 ${groups.length + 1}`;
    const imagePrompt =
      typeof record.image_prompt === 'string' && record.image_prompt.trim()
        ? record.image_prompt.trim()
        : typeof record.imagePrompt === 'string' && record.imagePrompt.trim()
          ? record.imagePrompt.trim()
          : undefined;

    groups.push({
      id: `scene-${groups.length + 1}-${i}`,
      title,
      sentenceIndexes,
      imagePrompt,
      imageIndex: null,
    });
  }

  if (groups.length === 0) {
    throw new Error('유효한 문장 번호가 포함된 장면 묶음이 없습니다. (문장 번호는 1부터 시작합니다.)');
  }

  const unassignedNumbers: number[] = [];
  for (let idx = 0; idx < totalSentenceCount; idx++) {
    if (!assigned.has(idx)) {
      unassignedNumbers.push(idx + 1);
    }
  }

  return { groups, unassignedNumbers };
}

export function createBalancedSceneGroups(
  sentences: BundleImagePromptInput['sentences'],
  groupSize: number = 3,
): BundleImageSceneGroup[] {
  const total = Array.isArray(sentences) ? sentences.length : 0;
  if (total === 0) return [];

  const safeSize = Math.max(1, Math.floor(groupSize));
  const chunks: number[][] = [];

  for (let start = 0; start < total; start += safeSize) {
    const end = Math.min(total, start + safeSize);
    const indexes: number[] = [];
    for (let idx = start; idx < end; idx++) {
      indexes.push(idx);
    }
    chunks.push(indexes);
  }

  if (chunks.length > 1 && chunks[chunks.length - 1].length === 1 && total > safeSize) {
    const orphan = chunks.pop()!;
    chunks[chunks.length - 1].push(...orphan);
  }

  return chunks.map((sentenceIndexes, idx) => {
    const firstNum = sentenceIndexes[0] + 1;
    const lastNum = sentenceIndexes[sentenceIndexes.length - 1] + 1;
    const rangeLabel = firstNum === lastNum ? `문장 ${firstNum}` : `문장 ${firstNum}~${lastNum}`;
    return {
      id: `scene-auto-${idx + 1}-${Date.now()}`,
      title: `장면 ${idx + 1} (${rangeLabel})`,
      sentenceIndexes,
      imageIndex: null,
    };
  });
}
