'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clipboard,
  Copy,
  FileJson,
  Loader2,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BundleGenerationDraft,
  BundleGenerationDraftCount,
  BundleGenerationDraftStatus,
  BundleGenerationPayload,
  RegisteredBundleSource,
  createBundleGenerationDrafts,
  deleteBundleGenerationDraft,
  getBundleGenerationPrompt,
  listBundleGenerationDrafts,
  listRegisteredBundleSources,
  saveBundleGenerationPrompt,
  updateBundleGenerationDraft,
} from '@/lib/supabase/services/bundle-generation-drafts';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import TwoStageGeneratorPanel from './TwoStageGeneratorPanel';
import {
  DEFAULT_OVERUSED_LIMIT,
  DEFAULT_UNDERUSED_LIMIT,
  RECOMMENDED_JAPANESE_OVERUSED_MIN_COUNT,
  VOCAB_LEVEL_BAND_OPTIONS,
  type VocabLevelBand,
  type VocabWordEntry,
  analyzeDraftVocabularyCoverage,
  buildVocabularyGuidanceSuffix,
  filterUnderusedWords,
  mapBundleLevelToVocabBand,
  selectOverusedWordPool,
  selectUnderusedWordPool,
  upsertVocabularyGuidanceInPrompt,
} from '@/lib/admin/bundle-vocab-coverage';

type Category = {
  id: string;
  name: string;
  name_en?: string | null;
};

const TRANSFER_KEY = 'langbridge:bundle-generation-draft';
const REGISTERED_BUNDLES_PER_PAGE = 20;

function parseDraftInput(input: string) {
  const parsed = parseJsonLikeInput(input);
  return Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.bundles)
      ? parsed.bundles
      : [parsed];
}

function parseJsonLikeInput(input: string) {
  const source = extractJsonSource(input);
  try {
    return JSON.parse(source);
  } catch (initialError) {
    const repaired = repairCommonJsonIssues(source);
    if (repaired !== source) {
      try {
        return JSON.parse(repaired);
      } catch {
        // Fall through to the original error so the reported position matches the pasted text.
      }
    }

    const message = initialError instanceof Error ? initialError.message : 'JSON 형식이 올바르지 않습니다.';
    throw new Error(`JSON 형식이 올바르지 않습니다. ${message}`);
  }
}

function extractJsonSource(input: string) {
  const trimmed = input.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const firstObject = trimmed.indexOf('{');
  const firstArray = trimmed.indexOf('[');
  const starts = [firstObject, firstArray].filter(index => index >= 0);
  if (starts.length === 0) return trimmed;

  const start = Math.min(...starts);
  const endChar = trimmed[start] === '[' ? ']' : '}';
  const end = trimmed.lastIndexOf(endChar);
  return end > start ? trimmed.slice(start, end + 1).trim() : trimmed;
}

function repairCommonJsonIssues(input: string) {
  return escapeUnescapedStringQuotes(input)
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/(["}\]\d])\s*\n\s*("[-\w]+"\s*:)/g, '$1,\n$2')
    .replace(/\b(true|false|null)\s*\n\s*("[-\w]+"\s*:)/g, '$1,\n$2');
}

function escapeUnescapedStringQuotes(input: string) {
  let output = '';
  let inString = false;
  let isEscaped = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];

    if (char === '"' && !isEscaped) {
      if (!inString) {
        inString = true;
        output += char;
      } else if (isLikelyClosingQuote(input, index)) {
        inString = false;
        output += char;
      } else {
        output += '\\"';
      }
      isEscaped = false;
      continue;
    }

    output += char;

    if (char === '\\' && !isEscaped) {
      isEscaped = true;
    } else {
      isEscaped = false;
    }
  }

  return output;
}

function isLikelyClosingQuote(input: string, quoteIndex: number) {
  for (let index = quoteIndex + 1; index < input.length; index += 1) {
    const char = input[index];
    if (/\s/.test(char)) continue;
    return char === ':' || char === ',' || char === '}' || char === ']';
  }

  return true;
}

function buildSourceJson(
  category: Category | undefined,
  registeredBundles: RegisteredBundleSource[],
  pendingDrafts: BundleGenerationDraft[],
  options?: {
    underusedWords?: VocabWordEntry[];
    overusedWords?: VocabWordEntry[];
  }
) {
  const underusedList = options?.underusedWords?.map(entry => entry.word.trim()).filter(Boolean) || [];
  const underusedSet = new Set(underusedList.map(word => word.toLowerCase()));
  const overusedList = options?.overusedWords
    ? options.overusedWords
        .map(entry => entry.word.trim())
        .filter(word => word && !underusedSet.has(word.toLowerCase()))
    : [];

  return {
    category: {
      id: category?.id || '',
      name: category?.name || '',
      name_en: category?.name_en || '',
    },
    ...(underusedList.length > 0
      ? {
          underusedWords: underusedList.join(', '),
        }
      : {}),
    ...(overusedList.length > 0
      ? {
          overusedWords: overusedList.join(', '),
        }
      : {}),
    registeredBundles: registeredBundles.map(bundle => ({
      title_en: bundle.title_en || '',
      description_en: bundle.description_en || '',
      items: bundle.items,
    })),
    pendingBundles: pendingDrafts.map(draft => draft.payload),
  };
}

function buildPrompt(
  category: Category | undefined
) {
  return `You are creating Japanese learning bundles for the category "${category?.name_en || category?.name || ''}".

Review the attached reference file containing bundles that are already registered or waiting for registration.
Using that file as context, create new bundles with distinct topics, English titles, English descriptions, and natural Japanese sentences.
Do not repeat existing bundle topics, titles, or exact sentences from the attached file.
Include Korean and English translations for the bundle title, description, and every Japanese sentence.
For every Japanese sentence, also include:
- "reading": full hiragana reading
- "romaji": natural romanized pronunciation
- "ruby_tokens": ordered furigana segments (e.g. [{"surface":"今日","reading":"きょう"},{"surface":"は"}]) whose concatenated "surface" values equal "sentence"
- "scramble_chunks": ordered bunsetsu phrase array for sentence scramble exercises
Each generated bundle must use one of the two payload shapes below.

Standard bundle:
{
  "title": "한국어 제목",
  "title_en": "English title",
  "description": "한국어 설명",
  "description_en": "English description",
  "items": [
    {
      "sentence": "私は朝にコーヒーを飲みます。",
      "reading": "わたしはあさにコーヒーをのみます。",
      "romaji": "watashi wa asa ni koohii o nomimasu.",
      "ruby_tokens": [
        { "surface": "私", "reading": "わたし" },
        { "surface": "は" },
        { "surface": "朝", "reading": "あさ" },
        { "surface": "にコーヒーを" },
        { "surface": "飲", "reading": "の" },
        { "surface": "みます。" }
      ],
      "scramble_chunks": ["私は", "朝に", "コーヒーを", "飲みます。"],
      "translation": "한국어 문장 번역",
      "translation_en": "English sentence translation"
    }
  ]
}

Conversation bundle:
{
  "title": "한국어 제목",
  "title_en": "English title",
  "description": "한국어 설명",
  "description_en": "English description",
  "type": "conversation",
  "speakers": [
    { "key": "a", "name": "ユキ", "role": "guest" },
    { "key": "b", "name": "ケンジ", "role": "host" }
  ],
  "items": [
    {
      "speaker": "a",
      "sentence": "Japanese sentence",
      "reading": "Full hiragana reading",
      "romaji": "Romanized pronunciation",
      "ruby_tokens": [
        { "surface": "漢字", "reading": "かんじ" }
      ],
      "scramble_chunks": ["文節1", "文節2"],
      "translation": "한국어 문장 번역",
      "translation_en": "English sentence translation"
    }
  ]
}

${buildVocabularyGuidanceSuffix({
  includeUnderused: true,
  includeOverused: true,
  underusedCount: 1,
  overusedCount: 1,
})}

Generate exactly one bundle and return only the selected standard or conversation JSON object.
Do not wrap the result in a "bundles" array and do not include markdown code fences or explanations.`;
}

export default function BundleItemsMaker({
  userId,
  categories,
  draftCounts,
  vocabWords = [],
}: {
  userId: string;
  categories: Category[];
  draftCounts: BundleGenerationDraftCount[];
  vocabWords?: VocabWordEntry[];
}) {
  const router = useRouter();
  const [selectedCategoryId, setSelectedCategoryId] = useState(categories[0]?.id || '');
  const [draftCountByCategory, setDraftCountByCategory] = useState<Record<string, number>>(() =>
    Object.fromEntries(draftCounts.map(item => [item.category_id, item.count]))
  );
  const [registeredBundles, setRegisteredBundles] = useState<RegisteredBundleSource[]>([]);
  const [drafts, setDrafts] = useState<BundleGenerationDraft[]>([]);
  const [jsonInput, setJsonInput] = useState('');
  const [promptInput, setPromptInput] = useState(() => buildPrompt(categories[0]));
  const [savedPrompt, setSavedPrompt] = useState(() => buildPrompt(categories[0]));
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSavingPrompt, setIsSavingPrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<'source' | 'prompt' | null>(null);
  const [registeredPage, setRegisteredPage] = useState(1);
  const [expandedBundleIds, setExpandedBundleIds] = useState<Set<string>>(new Set());
  const [includeUnderusedWords, setIncludeUnderusedWords] = useState(true);
  const [includeOverusedWords, setIncludeOverusedWords] = useState(true);
  const [vocabLevelBand, setVocabLevelBand] = useState<VocabLevelBand>('all');
  const [underusedPoolPage, setUnderusedPoolPage] = useState(0);
  const [generatorMode, setGeneratorMode] = useState<'auto' | 'manual'>('auto');

  const selectedCategory = categories.find(category => category.id === selectedCategoryId);

  const underusedStats = useMemo(() => {
    const allUnderused = filterUnderusedWords(vocabWords, { levelBand: 'all' });
    let oneSentenceCount = 0;
    let twoSentenceCount = 0;
    for (const entry of allUnderused) {
      if (entry.sentenceCount === 1) oneSentenceCount += 1;
      else if (entry.sentenceCount === 2) twoSentenceCount += 1;
    }
    return { oneSentenceCount, twoSentenceCount };
  }, [vocabWords]);

  const underusedSelection = useMemo(
    () =>
      selectUnderusedWordPool(vocabWords, {
        levelBand: vocabLevelBand,
        limit: DEFAULT_UNDERUSED_LIMIT,
        page: underusedPoolPage,
      }),
    [vocabWords, vocabLevelBand, underusedPoolPage]
  );

  const overusedSelection = useMemo(
    () =>
      selectOverusedWordPool(vocabWords, {
        levelBand: vocabLevelBand,
        minSentenceCount: RECOMMENDED_JAPANESE_OVERUSED_MIN_COUNT,
        limit: DEFAULT_OVERUSED_LIMIT,
      }),
    [vocabWords, vocabLevelBand]
  );

  const vocabGuidanceSuffix = useMemo(
    () =>
      buildVocabularyGuidanceSuffix({
        includeUnderused: includeUnderusedWords,
        includeOverused: includeOverusedWords,
        underusedCount: underusedSelection.pool.length,
        overusedCount: overusedSelection.pool.length,
      }),
    [
      includeUnderusedWords,
      includeOverusedWords,
      underusedSelection.pool.length,
      overusedSelection.pool.length,
    ]
  );

  const loadCategoryData = async (categoryId: string) => {
    if (!categoryId) return;
    setIsLoading(true);
    setError(null);
    try {
      const [registered, pending, storedPrompt] = await Promise.all([
        listRegisteredBundleSources(categoryId),
        listBundleGenerationDrafts(categoryId),
        getBundleGenerationPrompt(categoryId),
      ]);
      setRegisteredBundles(registered);
      setDrafts(pending);
      setDraftCountByCategory(current => ({
        ...current,
        [categoryId]: pending.length,
      }));
      const category = categories.find(item => item.id === categoryId);
      const nextPrompt = storedPrompt?.prompt || buildPrompt(category);
      setPromptInput(nextPrompt);
      setSavedPrompt(nextPrompt);
    } catch (loadError: any) {
      setError(loadError.message || '카테고리 자료를 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setRegisteredPage(1);
    setExpandedBundleIds(new Set());
    void loadCategoryData(selectedCategoryId);
  }, [categories, selectedCategoryId]);

  const existingSentenceSet = useMemo(() => new Set([
    ...registeredBundles.flatMap(bundle => bundle.items),
    ...drafts.flatMap(draft => draft.payload.items.map(item => item.sentence)),
  ].map(sentence => sentence.trim().toLowerCase())), [registeredBundles, drafts]);
  const registeredTotalPages = Math.max(
    1,
    Math.ceil(registeredBundles.length / REGISTERED_BUNDLES_PER_PAGE)
  );
  const displayedRegisteredBundles = useMemo(() => {
    const safePage = Math.min(registeredPage, registeredTotalPages);
    const startIndex = (safePage - 1) * REGISTERED_BUNDLES_PER_PAGE;
    return registeredBundles.slice(startIndex, startIndex + REGISTERED_BUNDLES_PER_PAGE);
  }, [registeredBundles, registeredPage, registeredTotalPages]);

  const toggleRegisteredBundle = (bundleId: string) => {
    setExpandedBundleIds(current => {
      const next = new Set(current);
      if (next.has(bundleId)) {
        next.delete(bundleId);
      } else {
        next.add(bundleId);
      }
      return next;
    });
  };

  const copyText = async (type: 'source' | 'prompt') => {
    const value = type === 'source'
      ? JSON.stringify(
          buildSourceJson(selectedCategory, registeredBundles, drafts, {
            ...(includeUnderusedWords && underusedSelection.pool.length > 0
              ? { underusedWords: underusedSelection.pool }
              : {}),
            ...(includeOverusedWords && overusedSelection.pool.length > 0
              ? { overusedWords: overusedSelection.pool }
              : {}),
          }),
          null,
          2
        )
      : promptInput;

    await navigator.clipboard.writeText(value);
    setCopied(type);
    window.setTimeout(() => setCopied(null), 1400);
  };

  const insertVocabularyGuidance = () => {
    if (!vocabGuidanceSuffix) return;
    setPromptInput(current => upsertVocabularyGuidanceInPrompt(current, vocabGuidanceSuffix));
  };

  const savePrompt = async () => {
    if (!selectedCategoryId) return;
    setIsSavingPrompt(true);
    setError(null);
    try {
      const saved = await saveBundleGenerationPrompt(userId, selectedCategoryId, promptInput);
      setPromptInput(saved.prompt);
      setSavedPrompt(saved.prompt);
    } catch (saveError: any) {
      setError(saveError.message || '프롬프트 저장에 실패했습니다.');
    } finally {
      setIsSavingPrompt(false);
    }
  };

  const resetPrompt = () => {
    const defaultPrompt = buildPrompt(selectedCategory);
    setPromptInput(defaultPrompt);
  };

  const saveJsonDrafts = async () => {
    if (!selectedCategoryId) return;
    setError(null);
    setIsSaving(true);

    try {
      const payloads = parseDraftInput(jsonInput);
      if (payloads.length === 0) {
        throw new Error('유효한 번들 초안을 찾지 못했습니다.');
      }

      await createBundleGenerationDrafts(userId, selectedCategoryId, payloads);
      setJsonInput('');
      await loadCategoryData(selectedCategoryId);
    } catch (saveError: any) {
      setError(saveError.message || '등록 대기 번들 저장에 실패했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const startBundleCreation = (draft: BundleGenerationDraft) => {
    sessionStorage.setItem(TRANSFER_KEY, JSON.stringify({
      generationDraftId: draft.id,
      category_id: draft.category_id,
      ...draft.payload,
    }));
    router.push('/admin/bundles/new?from=make-items');
  };

  const handleSaveGeneratedDraft = async (
    payload: BundleGenerationPayload,
    openAfterSave: boolean
  ) => {
    if (!selectedCategoryId) {
      throw new Error('카테고리를 선택해주세요.');
    }
    const created = await createBundleGenerationDrafts(userId, selectedCategoryId, [payload]);
    const savedDraft = Array.isArray(created) ? (created[0] as BundleGenerationDraft | undefined) : undefined;
    await loadCategoryData(selectedCategoryId);
    if (openAfterSave && savedDraft) {
      startBundleCreation({
        ...savedDraft,
        payload,
      });
    }
  };

  return (
    <div className="md:ml-64 min-h-[calc(100vh-5rem)] bg-editorial-bg p-4 pb-24 pt-20 text-editorial-ink transition-colors duration-300 dark:bg-editorial-darkBg dark:text-editorial-darkInk md:p-8 md:pb-8 md:pt-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <Link
              href="/admin/bundles"
              className="rounded-xl border border-editorial-border bg-editorial-surface p-2 text-editorial-inkMuted transition-colors hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="font-editorial text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">번들 문장 생성</h1>
              <p className="text-sm text-editorial-inkMuted">기존 자료를 참고해 새 번들 문장 초안을 관리합니다.</p>
            </div>
          </div>
          <select
            value={selectedCategoryId}
            onChange={event => setSelectedCategoryId(event.target.value)}
            className="w-full md:w-auto md:min-w-64 rounded-2xl border border-editorial-border bg-editorial-surface px-4 py-3 font-bold text-editorial-inkMuted outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
          >
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.name_en || category.name} ({draftCountByCategory[category.id] || 0})
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700 dark:border-red-900/50 dark:bg-red-900/10 dark:text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5 md:gap-4">
          <SummaryCard label="등록된 번들" value={registeredBundles.length} />
          <SummaryCard label="등록 대기 번들" value={drafts.length} />
          <SummaryCard label="참고 문장" value={existingSentenceSet.size} />
        </div>

        <section className="rounded-3xl border border-editorial-border bg-editorial-surface p-4 sm:p-6 shadow-sm dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <h2 className="flex items-center gap-2 font-editorial text-xl font-semibold text-editorial-ink dark:text-editorial-darkInk">
                <Sparkles className="h-5 w-5 text-editorial-primary" />
                번들 생성 워크스페이스
              </h2>
              <p className="mt-1 text-xs text-editorial-inkMuted">
                교육 콘텐츠 생성(API 1)과 학습 데이터 가공(API 2)을 분리해 품질과 정합성을 높입니다.
              </p>
            </div>
            <div className="grid w-full grid-cols-2 rounded-full border border-editorial-border bg-editorial-surfaceLow p-1 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:inline-flex sm:w-auto">
              <button
                type="button"
                onClick={() => setGeneratorMode('auto')}
                className={`rounded-full px-3 sm:px-4 py-1.5 text-center font-sans text-xs font-semibold transition-colors ${
                  generatorMode === 'auto'
                    ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                    : 'text-editorial-inkMuted hover:text-editorial-ink dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk'
                }`}
              >
                2단계 AI 자동 생성
              </button>
              <button
                type="button"
                onClick={() => setGeneratorMode('manual')}
                className={`rounded-full px-3 sm:px-4 py-1.5 text-center font-sans text-xs font-semibold transition-colors ${
                  generatorMode === 'manual'
                    ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                    : 'text-editorial-inkMuted hover:text-editorial-ink dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk'
                }`}
              >
                수동 프롬프트 · JSON 입력
              </button>
            </div>
          </div>

          {vocabWords.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-editorial-border bg-editorial-surfaceLow/80 px-4 py-3 text-xs dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest/50">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-editorial-inkMuted dark:text-editorial-darkInk">
                  <input
                    type="checkbox"
                    checked={includeUnderusedWords}
                    onChange={event => setIncludeUnderusedWords(event.target.checked)}
                    className="h-4 w-4 rounded border-editorial-border text-editorial-primary focus:ring-editorial-secondaryBg/70"
                  />
                  저빈도 내용어 풀 포함 (1문장 우선 · {underusedSelection.pool.length}개)
                </label>

                <div className="flex items-center gap-1.5">
                  <select
                    value={vocabLevelBand}
                    onChange={event => {
                      setVocabLevelBand(event.target.value as VocabLevelBand);
                      setUnderusedPoolPage(0);
                    }}
                    disabled={!includeUnderusedWords && !includeOverusedWords}
                    className="rounded-lg border border-editorial-border bg-editorial-surface px-2.5 py-1 text-xs font-semibold text-editorial-inkMuted disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
                    aria-label="어휘 난이도 선택"
                  >
                    {VOCAB_LEVEL_BAND_OPTIONS.map(option => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  {includeUnderusedWords && underusedSelection.totalPages > 1 && (
                    <button
                      type="button"
                      onClick={() => setUnderusedPoolPage(page => (page + 1) % underusedSelection.totalPages)}
                      className="rounded-lg border border-editorial-border bg-editorial-surface px-2.5 py-1 text-xs font-bold text-editorial-primary hover:bg-editorial-secondaryBg/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkPrimary"
                    >
                      다음 60개 ({underusedSelection.currentPage + 1}/{underusedSelection.totalPages})
                    </button>
                  )}
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-editorial-inkMuted dark:text-editorial-darkInk">
                  <input
                    type="checkbox"
                    checked={includeOverusedWords}
                    onChange={event => setIncludeOverusedWords(event.target.checked)}
                    className="h-4 w-4 rounded border-editorial-border text-editorial-primary focus:ring-editorial-secondaryBg/70"
                  />
                  다빈도 내용어 회피 포함 ({RECOMMENDED_JAPANESE_OVERUSED_MIN_COUNT}문장 이상 · 상위 {overusedSelection.pool.length}개)
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <span>
                  전체 {vocabWords.length.toLocaleString()}개 · 1문장 {underusedStats.oneSentenceCount.toLocaleString()}개 · 2문장 {underusedStats.twoSentenceCount.toLocaleString()}개
                </span>
              </div>
            </div>
          )}

          {generatorMode === 'auto' ? (
            <div className="mt-5">
              <TwoStageGeneratorPanel
                categoryId={selectedCategoryId}
                categoryName={selectedCategory?.name || selectedCategory?.name_en || ''}
                underusedWords={
                  includeUnderusedWords ? underusedSelection.pool.map(entry => entry.word) : []
                }
                overusedWords={
                  includeOverusedWords ? overusedSelection.pool.map(entry => entry.word) : []
                }
                existingSentences={existingSentenceSet}
                onPreferredLevelChange={(level) => {
                  setVocabLevelBand(mapBundleLevelToVocabBand(level));
                  setUnderusedPoolPage(0);
                }}
                onSaveDraft={handleSaveGeneratedDraft}
              />
            </div>
          ) : (
            <div className="mt-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-editorial-inkMuted">기존 등록 자료와 대기 자료를 함께 복사해 외부 LLM에서 직접 생성할 수 있습니다.</p>
                <div className="flex flex-wrap gap-2">
                  <CopyButton
                    label={copied === 'source' ? '복사됨' : '자료 JSON 복사'}
                    active={copied === 'source'}
                    onClick={() => void copyText('source')}
                  />
                  <CopyButton
                    label={copied === 'prompt' ? '복사됨' : 'ChatGPT 프롬프트 복사'}
                    active={copied === 'prompt'}
                    onClick={() => void copyText('prompt')}
                  />
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
                <textarea
                  value={jsonInput}
                  onChange={event => setJsonInput(event.target.value)}
                  placeholder='ChatGPT가 생성한 단일 번들 JSON 객체를 붙여넣으세요.'
                  className="min-h-64 w-full resize-y rounded-2xl border border-editorial-darkBorder bg-editorial-darkSurfaceLowest p-4 font-mono text-xs text-editorial-darkInk outline-none ring-editorial-secondaryBg/70 focus:ring-4"
                />
                <button
                  type="button"
                  onClick={() => void saveJsonDrafts()}
                  disabled={!jsonInput.trim() || isSaving}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-editorial-primary px-6 py-4 font-bold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 lg:self-end"
                >
                  {isSaving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Plus className="h-5 w-5" />}
                  대기 목록에 추가
                </button>
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-black uppercase tracking-wide text-editorial-inkMuted">
                      ChatGPT 프롬프트
                    </label>
                    {promptInput !== savedPrompt && (
                      <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-black text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                        저장되지 않은 변경
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {vocabGuidanceSuffix && (
                      <button
                        type="button"
                        onClick={insertVocabularyGuidance}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-editorial-primary/35 bg-editorial-secondaryBg/70 px-3 py-1.5 text-xs font-bold text-editorial-primary hover:bg-editorial-secondaryBg dark:border-editorial-darkPrimary/45 dark:bg-editorial-darkSecondaryBg/50 dark:text-editorial-darkPrimary"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        어휘 가이드 삽입
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={resetPrompt}
                      className="rounded-lg px-3 py-1.5 text-xs font-bold text-editorial-inkMuted hover:bg-editorial-surfaceMid dark:hover:bg-editorial-darkSurfaceHigh"
                    >
                      기본값
                    </button>
                    <button
                      type="button"
                      onClick={() => void savePrompt()}
                      disabled={isSavingPrompt || !promptInput.trim() || promptInput === savedPrompt}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-editorial-primary px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
                    >
                      {isSavingPrompt ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                      프롬프트 저장
                    </button>
                  </div>
                </div>
                <textarea
                  value={promptInput}
                  onChange={event => setPromptInput(event.target.value)}
                  className="min-h-72 w-full resize-y rounded-2xl border border-editorial-border bg-editorial-surfaceLow p-4 font-mono text-xs text-editorial-inkMuted outline-none ring-editorial-secondaryBg/70 focus:border-editorial-primary focus:ring-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest dark:text-editorial-darkInk"
                />
              </div>
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-editorial-ink dark:text-editorial-darkInk">등록 대기 번들</h2>
            <p className="text-xs text-editorial-inkMuted">제목·설명·문장을 검토한 뒤 기존 번들 생성 화면으로 전달합니다.</p>
          </div>
          {isLoading ? (
            <LoadingPanel />
          ) : drafts.length === 0 ? (
            <EmptyPanel text="이 카테고리에 등록 대기 중인 번들이 없습니다." />
          ) : (
            <div className="space-y-4">
              {drafts.map(draft => (
                <DraftCard
                  key={draft.id}
                  draft={draft}
                  vocabWords={vocabWords}
                  existingSentences={new Set([
                    ...registeredBundles.flatMap(bundle => bundle.items),
                    ...drafts
                      .filter(otherDraft => otherDraft.id !== draft.id)
                      .flatMap(otherDraft => otherDraft.payload.items.map(item => item.sentence)),
                  ].map(sentence => sentence.toLowerCase()))}
                  onRefresh={() => loadCategoryData(selectedCategoryId)}
                  onStart={() => startBundleCreation(draft)}
                />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-editorial-ink dark:text-editorial-darkInk">기존 등록 번들</h2>
            <p className="text-xs text-editorial-inkMuted">화면에는 요약만 표시하며, 복사 자료에는 전체 일본어 문장이 포함됩니다.</p>
          </div>
          {isLoading ? (
            <LoadingPanel />
          ) : registeredBundles.length === 0 ? (
            <EmptyPanel text="이 카테고리에 등록된 번들이 없습니다." />
          ) : (
            <div className="space-y-4">
              <div className="overflow-hidden rounded-3xl border border-editorial-border bg-editorial-surface shadow-sm dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
                <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_100px_80px] gap-4 border-b border-editorial-border bg-editorial-surfaceLow px-5 py-3 text-xs font-black uppercase tracking-wide text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh/60 md:grid">
                  <span>Title</span>
                  <span>Description</span>
                  <span>Sentences</span>
                  <span />
                </div>
                {displayedRegisteredBundles.map(bundle => {
                  const expanded = expandedBundleIds.has(bundle.id);
                  return (
                    <article key={bundle.id} className="border-b border-editorial-border last:border-b-0 dark:border-editorial-darkBorder">
                      <div className="grid gap-3 px-5 py-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_100px_80px] md:items-center md:gap-4">
                        <h3 className="truncate font-extrabold text-editorial-ink dark:text-editorial-darkInk">
                          {bundle.title_en || 'Untitled bundle'}
                        </h3>
                        <p className="line-clamp-2 text-sm text-editorial-inkMuted">
                          {bundle.description_en || 'No English description'}
                        </p>
                        <span className="text-xs font-bold text-editorial-primary dark:text-editorial-darkPrimary">
                          {bundle.items.length}개
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRegisteredBundle(bundle.id)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-editorial-inkMuted transition-colors hover:bg-editorial-surfaceMid hover:text-editorial-primary dark:hover:bg-editorial-darkSurfaceHigh"
                        >
                          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          {expanded ? '접기' : '보기'}
                        </button>
                      </div>
                      {expanded && (
                        <ol className="grid gap-2 border-t border-editorial-border bg-editorial-surfaceLow/70 px-5 py-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest/40 md:grid-cols-2">
                          {bundle.items.map((sentence, index) => (
                            <li key={`${bundle.id}-${index}`} className="flex gap-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                              <span className="font-bold text-editorial-primary">{index + 1}.</span>
                              <span>{sentence}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </article>
                  );
                })}
              </div>

              {registeredTotalPages > 1 && (
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setRegisteredPage(page => Math.max(1, page - 1))}
                    disabled={registeredPage <= 1}
                    className="rounded-xl border border-editorial-border p-2 text-editorial-inkMuted disabled:opacity-30 dark:border-editorial-darkBorder"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-bold text-editorial-inkMuted">
                    {registeredPage} / {registeredTotalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRegisteredPage(page => Math.min(registeredTotalPages, page + 1))}
                    disabled={registeredPage >= registeredTotalPages}
                    className="rounded-xl border border-editorial-border p-2 text-editorial-inkMuted disabled:opacity-30 dark:border-editorial-darkBorder"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function DraftCard({
  draft,
  vocabWords,
  existingSentences,
  onRefresh,
  onStart,
}: {
  draft: BundleGenerationDraft;
  vocabWords: VocabWordEntry[];
  existingSentences: Set<string>;
  onRefresh: () => Promise<void>;
  onStart: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [payloadJson, setPayloadJson] = useState(JSON.stringify(draft.payload, null, 2));
  const [notes, setNotes] = useState(draft.notes || '');

  const duplicateCount = draft.payload.items.filter(
    item => existingSentences.has(item.sentence.toLowerCase())
  ).length;
  const vocabCoverage = useMemo(
    () =>
      vocabWords.length > 0
        ? analyzeDraftVocabularyCoverage(
            draft.payload.items.map(item => item.sentence),
            vocabWords
          )
        : { matchedUnderusedWords: [], estimatedNewTokens: [] },
    [draft.payload.items, vocabWords]
  );

  const save = async (status: BundleGenerationDraftStatus = draft.status) => {
    setIsWorking(true);
    try {
      await updateBundleGenerationDraft(draft.id, {
        payload: parseJsonLikeInput(payloadJson),
        notes,
        status,
      });
      setIsEditing(false);
      await onRefresh();
    } finally {
      setIsWorking(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('이 등록 대기 번들을 삭제할까요?')) return;
    setIsWorking(true);
    try {
      await deleteBundleGenerationDraft(draft.id);
      await onRefresh();
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <article className="rounded-3xl border border-editorial-border bg-editorial-surface p-4 sm:p-6 shadow-sm dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      {isEditing ? (
        <div className="space-y-3">
          <textarea
            value={payloadJson}
            onChange={event => setPayloadJson(event.target.value)}
            className="min-h-96 w-full rounded-xl border border-editorial-border bg-editorial-darkSurfaceLowest px-4 py-3 font-mono text-xs text-editorial-darkInk dark:border-editorial-darkBorder"
            placeholder="일반형 또는 대화형 번들 JSON"
          />
          <input
            value={notes}
            onChange={event => setNotes(event.target.value)}
            className="w-full rounded-xl border border-editorial-border bg-editorial-surface px-4 py-3 text-sm dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLowest"
            placeholder="관리 메모"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setIsEditing(false)} className="rounded-xl px-4 py-2 font-bold text-editorial-inkMuted">
              <X className="inline h-4 w-4" /> 취소
            </button>
            <button type="button" onClick={() => void save()} disabled={isWorking} className="rounded-xl bg-editorial-primary px-4 py-2 font-bold text-white">
              <Save className="mr-1 inline h-4 w-4" /> 저장
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col justify-between gap-4 md:flex-row">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-extrabold text-editorial-ink dark:text-editorial-darkInk">{draft.payload.title_en}</h3>
                <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-black uppercase text-amber-700 dark:bg-amber-900/20 dark:text-amber-300">
                  {draft.status}
                </span>
                {draft.payload.type === 'conversation' && (
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-black text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
                    conversation
                  </span>
                )}
                {typeof draft.payload.level === 'number' && draft.payload.level >= 1 && draft.payload.level <= 6 && (
                  <span className="rounded-full bg-editorial-secondaryBg px-2 py-1 text-[10px] font-black text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg/60 dark:text-editorial-darkSecondaryInk">
                    {getBundleLevelDisplay(draft.payload.level, 'ko').shortLabel}
                  </span>
                )}
                {draft.payload.items.length > 0 &&
                  draft.payload.items.every(
                    item =>
                      Boolean(item.reading) &&
                      Array.isArray(item.ruby_tokens) &&
                      item.ruby_tokens.length > 0 &&
                      Array.isArray(item.scramble_chunks) &&
                      item.scramble_chunks.length > 0
                  ) && (
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-black text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300">
                      2단계 가공 완료
                    </span>
                  )}
                {duplicateCount > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-1 text-[10px] font-black text-red-600 dark:bg-red-900/20">
                    기존 문장 중복 {duplicateCount}
                  </span>
                )}
                {vocabCoverage.matchedUnderusedWords.length > 0 && (
                  <span
                    className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-black text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300"
                    title={vocabCoverage.matchedUnderusedWords.join(', ')}
                  >
                    저빈도 재활용 {vocabCoverage.matchedUnderusedWords.length}개
                  </span>
                )}
                {vocabCoverage.estimatedNewTokens.length > 0 && (
                  <span
                    className="rounded-full bg-editorial-secondaryBg/70 px-2 py-1 text-[10px] font-black text-editorial-primary dark:bg-editorial-darkSecondaryBg/40 dark:text-editorial-darkPrimary"
                    title={vocabCoverage.estimatedNewTokens.slice(0, 20).join(', ')}
                  >
                    신규 추정 {vocabCoverage.estimatedNewTokens.length}개
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-editorial-inkMuted">{draft.payload.description_en}</p>
              {draft.notes && <p className="mt-2 text-xs font-bold text-editorial-primary">메모: {draft.notes}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setIsEditing(true)} className="rounded-xl border border-editorial-border px-3 py-2 text-xs font-bold dark:border-editorial-darkBorder">
                <Pencil className="mr-1 inline h-4 w-4" /> 수정
              </button>
              <button type="button" onClick={() => void save('ready')} disabled={isWorking} className="rounded-xl border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-600">
                <Check className="mr-1 inline h-4 w-4" /> 준비 완료
              </button>
              <button type="button" onClick={onStart} className="flex-1 sm:flex-none rounded-xl bg-editorial-primary px-3 py-2 text-xs font-bold text-white">
                <FileJson className="mr-1 inline h-4 w-4" /> 번들 등록
              </button>
              <button type="button" onClick={() => void remove()} disabled={isWorking} aria-label="초안 삭제" className="rounded-xl px-3 py-2 text-xs font-bold text-red-500">
                <Trash2 className="inline h-4 w-4" />
              </button>
            </div>
          </div>
          <ol className="mt-4 grid gap-2 md:grid-cols-2">
            {draft.payload.items.map((item, index) => {
              const duplicate = existingSentences.has(item.sentence.toLowerCase());
              return (
                <li key={`${draft.id}-${index}`} className={`rounded-xl px-3 py-2 text-sm ${duplicate ? 'bg-red-50 text-red-700 dark:bg-red-900/10 dark:text-red-300' : 'bg-editorial-surfaceLow text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'}`}>
                  <span className="mr-2 font-bold text-editorial-primary">{index + 1}.</span>{item.sentence}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </article>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-editorial-border bg-editorial-surface p-3.5 sm:p-5 shadow-sm dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <p className="text-[11px] sm:text-xs font-bold text-editorial-inkMuted truncate">{label}</p>
      <p className="mt-1 font-mono text-xl sm:text-2xl font-black tabular-nums text-editorial-ink dark:text-editorial-darkInk">{value}</p>
    </div>
  );
}

function CopyButton({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-2 rounded-xl border border-editorial-border px-4 py-2 text-xs font-bold dark:border-editorial-darkBorder">
      {active ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
      {label}
    </button>
  );
}

function LoadingPanel() {
  return (
    <div className="flex items-center justify-center rounded-3xl border border-editorial-border bg-editorial-surface p-12 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <Loader2 className="h-6 w-6 animate-spin text-editorial-primary" />
    </div>
  );
}

function EmptyPanel({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-editorial-border bg-editorial-surface p-10 text-center text-sm text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <Clipboard className="mx-auto mb-2 h-6 w-6" />
      {text}
    </div>
  );
}
