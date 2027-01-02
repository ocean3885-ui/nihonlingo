'use client';

import { useEffect, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCw,
  CheckCheck,
  Check,
  Layers,
  Square,
} from 'lucide-react';
import {
  classifyAutoVerifyResult,
  getWordBodyFieldChanges,
  isAutoVerifySafeCategory,
  normalizeGrammarValue,
  normalizeMeaningMap,
  normalizeOptionalText,
} from '@/lib/words/auto-verify';
import type { AutoVerifyReviewCategory } from '@/lib/words/auto-verify';
import type { AutoVerifyScanProgress } from './hooks/useAutoVerification';
import { formatDifficulty, formatPOS } from './words.utils';

interface DistractorData {
  id?: string | number;
  word: string;
  meaning_ko: string | null;
  meaning_en: string | null;
}

export interface KanjiInfoEntry {
  meaning_ko?: string;
  meaning_en?: string;
  onyomi?: string;
  kunyomi?: string;
}

export interface ContextSentence {
  sentence: string;
  translation?: string | null;
  used_as?: string | null;
}

interface WordData {
  lang_code?: string;
  word: string;
  reading?: string | null;
  romaji?: string | null;
  jlpt_level?: string | null;
  kanji_info?: Record<string, KanjiInfoEntry>;
  pos: string[];
  meaning_ko: Record<string, string[]>;
  meaning_en: Record<string, string[]>;
  gender: string | null;
  declensions?: any;
  conjugations?: any;
  difficulty: number;
  distractors: DistractorData[];
}

export interface AutoVerifyResult {
  id: number;
  status: 'valid' | 'corrected' | 'flagged';
  review_category?: AutoVerifyReviewCategory;
  reason: string;
  context_sentences?: ContextSentence[];
  original_data: WordData;
  corrected_data: WordData | null;
}

type WizardDecisionAction = 'approve' | 'reapprove' | 'confirm' | 'reject' | 'incomplete' | 'hold';

interface AutoVerifyWizardProps {
  isOpen: boolean;
  onClose: () => void;
  isScanning: boolean;
  results: AutoVerifyResult[];
  currentWizardIndex: number;
  setCurrentWizardIndex: React.Dispatch<React.SetStateAction<number>>;
  handleWizardAction: (
    action: WizardDecisionAction,
    selectedCorrection?: WordData
  ) => Promise<void>;
  loading: boolean;
  decisionsByWordId?: Record<number, WizardDecisionAction>;
  onBulkApproveSafe?: () => Promise<void>;
  onRetryItem?: (wordId: number) => Promise<void>;
  isBulkSaving?: boolean;
  retryingWordId?: number | null;
  scanProgress?: AutoVerifyScanProgress | null;
  onStopScanning?: () => void;
  hasPersistedSession?: boolean;
}

type ChangeSelection = {
  word: boolean;
  reading: boolean;
  romaji: boolean;
  jlpt_level: boolean;
  kanji_info: boolean;
  pos: boolean;
  gender: boolean;
  difficulty: boolean;
  meaning_ko: boolean;
  meaning_en: boolean;
  declensions: boolean;
  conjugations: boolean;
  distractors: Record<number, boolean>;
};

const GRAMMAR_FIELD_LABELS: Record<string, string> = {
  group: '활용 그룹',
  dictionary: '사전형',
  polite: '정중형 (ます/です)',
  te: 'て형',
  past: '과거형 (た형)',
  negative: '부정형 (ない형)',
  past_negative: '과거 부정형',
  potential: '가능형',
  volitional: '의지형',
  passive: '수동형',
  causative: '사역형',
  meaning_ko: '한국어 뜻',
  meaning_en: '영어 뜻',
  onyomi: '음독',
  kunyomi: '훈독',
};

const GROUP_VALUE_LABELS: Record<string, string> = {
  godan: '5단 동사 (godan)',
  ichidan: '1단 동사 (ichidan)',
  irregular: '불규칙 동사 (irregular)',
  'i-adj': 'い형용사 (i-adj)',
  'na-adj': 'な형용사 (na-adj)',
};

function formatDiffPath(path: string): string {
  return path
    .split(' > ')
    .map((segment) => GRAMMAR_FIELD_LABELS[segment] || segment)
    .join(' · ');
}

function formatDiffValue(path: string, value: string): string {
  if (path === 'group') {
    return GROUP_VALUE_LABELS[value.toLowerCase()] || value;
  }
  return value;
}

const DECISION_LABELS: Record<WizardDecisionAction, string> = {
  approve: '승인완료',
  reapprove: '승인재검수',
  confirm: '확인됨',
  reject: '반려완료',
  incomplete: '미완료',
  hold: '보류',
};

const CATEGORY_META: Record<
  AutoVerifyReviewCategory,
  {
    label: string;
    dotClass: string;
    pillClass: string;
  }
> = {
  valid: {
    label: '이상 없음',
    dotClass: 'bg-emerald-500',
    pillClass:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300',
  },
  distractors_only: {
    label: '오답만 추가',
    dotClass: 'bg-editorial-tertiaryInk dark:bg-editorial-darkTertiaryInk',
    pillClass:
      'border-editorial-border bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/60 dark:text-editorial-darkTertiaryInk',
  },
  word_corrected: {
    label: '본체 교정',
    dotClass: 'bg-amber-500',
    pillClass:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300',
  },
  flagged: {
    label: '주의 요망',
    dotClass: 'bg-red-500',
    pillClass:
      'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300',
  },
};

function getResultCategory(item: AutoVerifyResult): AutoVerifyReviewCategory {
  return item.review_category ?? classifyAutoVerifyResult(item);
}

function isDistractorChanged(original: DistractorData | undefined, corrected: DistractorData) {
  if (!original) return true;
  return (
    normalizeOptionalText(corrected.word) !== normalizeOptionalText(original.word) ||
    normalizeOptionalText(corrected.meaning_ko) !== normalizeOptionalText(original.meaning_ko) ||
    normalizeOptionalText(corrected.meaning_en) !== normalizeOptionalText(original.meaning_en)
  );
}

function buildDefaultSelection(result: AutoVerifyResult): ChangeSelection {
  const original = result.original_data;
  const corrected = result.corrected_data;
  if (!corrected) {
    return {
      word: false,
      reading: false,
      romaji: false,
      jlpt_level: false,
      kanji_info: false,
      pos: false,
      gender: false,
      difficulty: false,
      meaning_ko: false,
      meaning_en: false,
      declensions: false,
      conjugations: false,
      distractors: {},
    };
  }

  const changes = getWordBodyFieldChanges(original, corrected);
  return {
    ...changes,
    distractors: Object.fromEntries(
      corrected.distractors.map((distractor, index) => [
        index,
        isDistractorChanged(original.distractors[index], distractor),
      ])
    ),
  };
}

function mergeSelectedCorrection(original: WordData, corrected: WordData, selection: ChangeSelection): WordData {
  return {
    lang_code: original.lang_code ?? corrected.lang_code,
    word: selection.word ? corrected.word : original.word,
    reading: selection.reading ? (corrected.reading ?? null) : (original.reading ?? null),
    romaji: selection.romaji ? (corrected.romaji ?? null) : (original.romaji ?? null),
    jlpt_level: selection.jlpt_level ? (corrected.jlpt_level ?? null) : (original.jlpt_level ?? null),
    kanji_info: selection.kanji_info ? (corrected.kanji_info ?? {}) : (original.kanji_info ?? {}),
    pos: selection.pos ? corrected.pos : original.pos,
    meaning_ko: selection.meaning_ko ? corrected.meaning_ko : original.meaning_ko,
    meaning_en: selection.meaning_en ? corrected.meaning_en : original.meaning_en,
    gender: selection.gender ? corrected.gender : original.gender,
    declensions: selection.declensions ? corrected.declensions : original.declensions,
    conjugations: selection.conjugations ? corrected.conjugations : original.conjugations,
    difficulty: selection.difficulty ? corrected.difficulty : original.difficulty,
    distractors: corrected.distractors.map((distractor, index) => {
      const originalDistractor = original.distractors[index];
      if (!originalDistractor) return distractor;
      return selection.distractors[index] ? distractor : originalDistractor;
    }),
  };
}

function MeaningByPos({
  meaning,
  pos,
  tone = 'default',
}: {
  meaning: unknown;
  pos: string[];
  tone?: 'default' | 'removed' | 'added';
}) {
  const meaningMap = normalizeMeaningMap(meaning);
  const orderedPos = Array.from(new Set([...pos, ...Object.keys(meaningMap)]));
  const toneClass = {
    default: 'text-editorial-ink dark:text-editorial-darkInk',
    removed: 'text-red-600 dark:text-red-300',
    added: 'text-emerald-700 dark:text-emerald-300',
  }[tone];

  if (orderedPos.length === 0) {
    return <span className={`font-sans text-sm font-medium ${toneClass}`}>-</span>;
  }

  return (
    <div className="mt-1 space-y-1.5">
      {orderedPos.map((posValue) => (
        <div key={posValue} className="flex items-start gap-2 font-sans text-sm">
          <span className="min-w-14 rounded border border-editorial-border/80 bg-editorial-surfaceLow px-1.5 py-0.5 text-center text-xs font-semibold text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
            {formatPOS(posValue)}
          </span>
          <span className={`font-medium ${toneClass}`}>
            {meaningMap[posValue]?.join(', ') || '-'}
          </span>
        </div>
      ))}
    </div>
  );
}

function hasNonEmptyObject(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).some((item) => {
    if (typeof item === 'string') return item.trim().length > 0;
    if (item && typeof item === 'object') return hasNonEmptyObject(item);
    return item !== null && item !== undefined;
  });
}

function formatGrammarDisplay(value: unknown): string {
  const normalized = normalizeGrammarValue(value);
  if (
    normalized &&
    typeof normalized === 'object' &&
    !Array.isArray(normalized) &&
    Object.keys(normalized).length === 0
  ) {
    return '없음';
  }
  if (typeof normalized === 'string') return normalized.trim() || '없음';
  if (typeof normalized === 'number' || typeof normalized === 'boolean') return String(normalized);
  return JSON.stringify(normalized);
}

type GrammarDiffRow = {
  path: string;
  original: string;
  corrected: string;
  type: 'added' | 'removed' | 'changed';
};

function flattenGrammarValue(value: unknown, path: string[] = []): Map<string, string> {
  const normalized = normalizeGrammarValue(value);
  const label = path.length > 0 ? path.join(' > ') : '전체';

  if (
    normalized === null ||
    normalized === undefined ||
    typeof normalized !== 'object' ||
    (Array.isArray(normalized) && normalized.length === 0)
  ) {
    return new Map([[label, formatGrammarDisplay(normalized)]]);
  }

  if (!Array.isArray(normalized) && Object.keys(normalized).length === 0) {
    return new Map([[label, '없음']]);
  }

  const entries = Array.isArray(normalized)
    ? normalized.map((item, index) => [String(index), item] as const)
    : Object.entries(normalized as Record<string, unknown>);

  return entries.reduce((acc, [key, item]) => {
    flattenGrammarValue(item, [...path, key]).forEach((itemValue, itemPath) => {
      acc.set(itemPath, itemValue);
    });
    return acc;
  }, new Map<string, string>());
}

function getGrammarDiffRows(original: unknown, corrected: unknown): GrammarDiffRow[] {
  const originalMap = flattenGrammarValue(original);
  const correctedMap = flattenGrammarValue(corrected);
  const paths = Array.from(new Set([...originalMap.keys(), ...correctedMap.keys()]))
    .sort((left, right) => left.localeCompare(right));

  return paths.flatMap((path) => {
    const originalValue = originalMap.get(path);
    const correctedValue = correctedMap.get(path);

    if (originalValue === correctedValue) return [];
    if (originalValue === '없음' && correctedValue === '없음') return [];

    return [{
      path,
      original: originalValue ?? '없음',
      corrected: correctedValue ?? '없음',
      type: originalValue === undefined || originalValue === '없음'
        ? 'added'
        : correctedValue === undefined || correctedValue === '없음'
          ? 'removed'
          : 'changed',
    }];
  });
}

function GrammarChangeComparison({
  label,
  original,
  corrected,
  checked,
  onCheckedChange,
}: {
  label: string;
  original: unknown;
  corrected: unknown;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  const diffRows = getGrammarDiffRows(original, corrected);

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/40 p-4 dark:border-amber-900/50 dark:bg-amber-950/20">
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">{label}</span>
        <div className="flex items-center gap-2">
          {onCheckedChange && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-editorial-border bg-editorial-surface px-2 py-1 font-sans text-xs font-semibold text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
              <input
                type="checkbox"
                checked={checked ?? true}
                onChange={(event) => onCheckedChange(event.target.checked)}
                className="h-3.5 w-3.5 accent-editorial-primary dark:accent-editorial-darkPrimary"
              />
              반영
            </label>
          )}
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-sans text-xs font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
            <span className="font-mono tabular-nums">{diffRows.length}</span>개 변경
          </span>
        </div>
      </div>
      <div className="space-y-2">
        {diffRows.map((row) => (
          <div
            key={row.path}
            className="rounded-lg border border-editorial-border bg-editorial-surface p-3 font-sans text-sm dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
          >
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="rounded border border-editorial-border/80 bg-editorial-surfaceLow px-2 py-0.5 font-sans text-xs font-semibold text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                {formatDiffPath(row.path)}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 font-sans text-xs font-semibold ${
                  row.type === 'added'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : row.type === 'removed'
                      ? 'border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300'
                      : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
                }`}
              >
                {row.type === 'added' ? '추가' : row.type === 'removed' ? '삭제' : '변경'}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-[1fr_auto_1fr] md:items-center">
              <div className="min-w-0 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2 text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-300">
                <span className="mb-1 block font-sans text-xs font-semibold text-red-600 dark:text-red-300">기존</span>
                <span className="break-words font-jp font-medium">{formatDiffValue(row.path, row.original)}</span>
              </div>
              <span className="hidden text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60 md:block">→</span>
              <div className="min-w-0 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/25 dark:text-emerald-300">
                <span className="mb-1 block font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-300">AI 교정안</span>
                <span className="break-words font-jp font-medium">{formatDiffValue(row.path, row.corrected)}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ApplyChangeToggle({
  checked,
  onChange,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-1.5 rounded border px-2 py-0.5 font-sans text-xs font-semibold ${
      checked
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
        : 'border-editorial-border/80 bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
    } ${disabled ? 'cursor-not-allowed opacity-70' : ''}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-3.5 w-3.5 accent-editorial-primary dark:accent-editorial-darkPrimary"
      />
      반영
    </label>
  );
}

function ComparisonFieldCard({
  label,
  changed,
  originalDisplay,
  correctedDisplay,
  valueClassName = 'font-sans text-sm',
  checked,
  onCheckedChange,
}: {
  label: string;
  changed: boolean;
  originalDisplay: string;
  correctedDisplay: string;
  valueClassName?: string;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
}) {
  return (
    <div
      className={`p-3 rounded-lg border space-y-1.5 ${
        changed
          ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
          : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-editorial-border/80 dark:border-editorial-darkBorder'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold truncate">{label}</span>
        <div className="flex shrink-0 items-center gap-1.5">
          {changed && onCheckedChange && (
            <ApplyChangeToggle checked={checked ?? true} onChange={onCheckedChange} />
          )}
          <span
            className={`font-sans text-xs font-semibold px-2 py-0.5 rounded-full border ${
              changed
                ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
                : 'border-transparent text-editorial-inkMuted dark:text-editorial-darkInkMuted'
            }`}
          >
            {changed ? '교정됨' : '유지'}
          </span>
        </div>
      </div>
      <div className="min-w-0">
        {changed ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${valueClassName} line-through text-red-600 dark:text-red-300 font-medium break-all`}>{originalDisplay}</span>
            <span className="text-editorial-inkMuted/60 text-sm">→</span>
            <span className={`${valueClassName} font-semibold text-emerald-700 dark:text-emerald-300 break-all`}>{correctedDisplay}</span>
          </div>
        ) : (
          <span className={`${valueClassName} font-semibold text-editorial-ink dark:text-editorial-darkInk block break-all`}>
            {originalDisplay}
          </span>
        )}
      </div>
    </div>
  );
}

function DistractorComparisonGrid({
  originalDistractors,
  correctedDistractors,
  currentSelection,
  onToggleDistractor,
}: {
  originalDistractors: DistractorData[];
  correctedDistractors: DistractorData[];
  currentSelection: ChangeSelection | null;
  onToggleDistractor: (index: number, checked: boolean) => void;
}) {
  const isAllNew = originalDistractors.length === 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block">
          오답 혼동 어휘 (<span className="font-mono tabular-nums">{correctedDistractors.length}</span>개){' '}
          {isAllNew ? '신규 제안' : '검수 비교'}
        </span>
        {isAllNew && (
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            전 항목 신규 추가
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {correctedDistractors.map((corrDist, idx) => {
          const origDist = originalDistractors[idx] || { word: '', meaning_ko: '', meaning_en: '' };
          const hasOriginal = Boolean(originalDistractors[idx]);
          const isDistWordChanged =
            normalizeOptionalText(corrDist.word) !== normalizeOptionalText(origDist.word);
          const isDistKoChanged =
            normalizeOptionalText(corrDist.meaning_ko) !== normalizeOptionalText(origDist.meaning_ko);
          const isDistEnChanged =
            normalizeOptionalText(corrDist.meaning_en) !== normalizeOptionalText(origDist.meaning_en);
          const hasAnyChanged = isDistWordChanged || isDistKoChanged || isDistEnChanged;

          return (
            <div
              key={idx}
              className={`p-3 border rounded-lg flex flex-col justify-between font-sans text-sm transition-colors ${
                hasAnyChanged
                  ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                  : 'border-editorial-border/80 bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow'
              }`}
            >
              <div className="flex items-center justify-between pb-1.5 border-b border-dashed border-editorial-border dark:border-editorial-darkBorder">
                <span className="font-sans text-sm font-semibold text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
                  오답 <span className="font-mono tabular-nums">#{idx + 1}</span>
                </span>
                <div className="flex items-center gap-2">
                  {hasAnyChanged && currentSelection && (
                    <ApplyChangeToggle
                      checked={!hasOriginal || Boolean(currentSelection.distractors[idx])}
                      disabled={!hasOriginal}
                      onChange={(checked) => onToggleDistractor(idx, checked)}
                    />
                  )}
                  <span
                    className={`font-sans text-xs font-semibold px-2 py-0.5 rounded-full border ${
                      hasAnyChanged
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-editorial-border/80 bg-editorial-surface text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                    }`}
                  >
                    {hasAnyChanged ? (hasOriginal ? '교체됨' : '신규') : '유지'}
                  </span>
                </div>
              </div>

              <div className="mt-2 space-y-1.5">
                <div>
                  <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted block font-semibold">
                    오답 단어
                  </span>
                  {isDistWordChanged && hasOriginal ? (
                    <div className="flex flex-wrap items-center gap-1.5 font-jp text-sm font-semibold break-words">
                      <span className="line-through text-red-600 dark:text-red-300">
                        {origDist.word || '없음'}
                      </span>
                      <span className="text-editorial-inkMuted/60">→</span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                        {corrDist.word}
                      </span>
                    </div>
                  ) : (
                    <span
                      className={`font-jp font-semibold break-words ${
                        hasAnyChanged
                          ? 'text-emerald-800 dark:text-emerald-300'
                          : 'text-editorial-ink dark:text-editorial-darkInk'
                      }`}
                    >
                      {corrDist.word}
                    </span>
                  )}
                </div>

                <div>
                  <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted block font-semibold">
                    한국어 뜻
                  </span>
                  {isDistKoChanged && hasOriginal ? (
                    <div className="flex flex-wrap items-center gap-1.5 font-sans text-sm break-words">
                      <span className="line-through text-red-600 dark:text-red-300">
                        {origDist.meaning_ko || '없음'}
                      </span>
                      <span className="text-editorial-inkMuted/60">→</span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                        {corrDist.meaning_ko}
                      </span>
                    </div>
                  ) : (
                    <span className="text-editorial-ink dark:text-editorial-darkInk break-words">
                      {corrDist.meaning_ko || '-'}
                    </span>
                  )}
                </div>

                <div>
                  <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted block font-semibold">
                    영어 뜻
                  </span>
                  {isDistEnChanged && hasOriginal ? (
                    <div className="flex flex-wrap items-center gap-1.5 font-sans text-sm break-words">
                      <span className="line-through text-red-600 dark:text-red-300">
                        {origDist.meaning_en || '없음'}
                      </span>
                      <span className="text-editorial-inkMuted/60">→</span>
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                        {corrDist.meaning_en}
                      </span>
                    </div>
                  ) : (
                    <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted break-words">
                      {corrDist.meaning_en || '-'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WordBodyReadOnlySection({
  original,
  showGenderRow,
}: {
  original: WordData;
  showGenderRow: boolean;
}) {
  const kanjiEntries = Object.entries(original.kanji_info || {});
  const originalConjugations = Object.entries(original.conjugations || {}).filter(
    ([, value]) => typeof value === 'string' && value.trim().length > 0
  );

  return (
    <div className="space-y-4">
      <h4 className="font-editorial text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk pb-1.5 border-b border-editorial-border dark:border-editorial-darkBorder">
        단어 기본 정보
      </h4>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            단어 원형
          </span>
          <p className="font-jp text-lg font-bold text-editorial-ink dark:text-editorial-darkInk">
            {original.word}
          </p>
        </div>
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            품사
          </span>
          <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk mt-1">
            {original.pos.map(formatPOS).join(', ') || '-'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            읽기 (후리가나)
          </span>
          <p className="font-jp text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {normalizeOptionalText(original.reading) || '없음'}
          </p>
        </div>
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            로마자
          </span>
          <p className="font-mono text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {normalizeOptionalText(original.romaji) || '없음'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            JLPT 레벨
          </span>
          <p className="font-mono text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {normalizeOptionalText(original.jlpt_level) || '미지정'}
          </p>
        </div>
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            난이도
          </span>
          <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {formatDifficulty(original.difficulty)}
          </p>
        </div>
      </div>

      {showGenderRow && (
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
            성별
          </span>
          <p className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {original.gender || '없음'}
          </p>
        </div>
      )}

      <div>
        <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
          뜻 (한국어)
        </span>
        <MeaningByPos meaning={original.meaning_ko} pos={original.pos} />
      </div>

      <div>
        <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
          뜻 (English)
        </span>
        <MeaningByPos meaning={original.meaning_en} pos={original.pos} />
      </div>

      {kanjiEntries.length > 0 && (
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1.5">
            한자 정보
          </span>
          <div className="flex flex-wrap gap-2">
            {kanjiEntries.map(([kanji, info]) => (
              <div
                key={kanji}
                className="rounded-lg border border-editorial-border bg-editorial-surface px-2.5 py-1.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
              >
                <span className="font-jp text-sm font-bold text-editorial-ink dark:text-editorial-darkInk mr-1.5">
                  {kanji}
                </span>
                <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  {[
                    info?.meaning_ko,
                    info?.meaning_en,
                    info?.onyomi && `음:${info.onyomi}`,
                    info?.kunyomi && `훈:${info.kunyomi}`,
                  ]
                    .filter(Boolean)
                    .join(' · ') || '-'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {originalConjugations.length > 0 && (
        <div>
          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1.5">
            활용형
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {originalConjugations.map(([key, value]) => (
              <div
                key={key}
                className="rounded border border-editorial-border/80 bg-editorial-surface px-2 py-1 text-xs dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
              >
                <span className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted mr-1">
                  {GRAMMAR_FIELD_LABELS[key] || key}:
                </span>
                <span className="font-jp font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  {formatDiffValue(key, String(value))}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AutoVerifyWizard({
  isOpen,
  onClose,
  isScanning,
  results,
  currentWizardIndex,
  setCurrentWizardIndex,
  handleWizardAction,
  loading,
  decisionsByWordId = {},
  onBulkApproveSafe,
  onRetryItem,
  isBulkSaving = false,
  retryingWordId = null,
  scanProgress = null,
  onStopScanning,
  hasPersistedSession = false,
}: AutoVerifyWizardProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const lastResultRefById = useRef<Map<number, AutoVerifyResult>>(new Map());
  const [selectionsByResultId, setSelectionsByResultId] = useState<Record<number, ChangeSelection>>({});
  const [expandedBodyWordId, setExpandedBodyWordId] = useState<number | null>(null);

  const currentItem = results[currentWizardIndex];
  const isBusy = loading || isBulkSaving || retryingWordId !== null;

  useEffect(() => {
    if (!currentItem || !currentItem.corrected_data) return;
    const prevRef = lastResultRefById.current.get(currentItem.id);
    if (prevRef === currentItem) return;

    lastResultRefById.current.set(currentItem.id, currentItem);
    setSelectionsByResultId((current) => ({
      ...current,
      [currentItem.id]: buildDefaultSelection(currentItem),
    }));
  }, [currentItem]);

  useEffect(() => {
    if (!isScanning && results.length === 0) {
      lastResultRefById.current.clear();
    }
  }, [isScanning, results.length]);

  const currentSelection = currentItem
    ? selectionsByResultId[currentItem.id] || buildDefaultSelection(currentItem)
    : null;

  const setCurrentSelectionValue = (
    key: keyof Omit<ChangeSelection, 'distractors'>,
    value: boolean
  ) => {
    if (!currentItem) return;
    setSelectionsByResultId((current) => ({
      ...current,
      [currentItem.id]: {
        ...(current[currentItem.id] || buildDefaultSelection(currentItem)),
        [key]: value,
      },
    }));
  };

  const setCurrentDistractorSelection = (index: number, value: boolean) => {
    if (!currentItem) return;
    setSelectionsByResultId((current) => {
      const selection = current[currentItem.id] || buildDefaultSelection(currentItem);
      return {
        ...current,
        [currentItem.id]: {
          ...selection,
          distractors: {
            ...selection.distractors,
            [index]: value,
          },
        },
      };
    });
  };

  const applySelectedChanges = (action: 'approve' | 'reapprove') => {
    if (!currentItem?.corrected_data || !currentSelection) {
      void handleWizardAction(action);
      return;
    }

    void handleWizardAction(
      action,
      mergeSelectedCorrection(currentItem.original_data, currentItem.corrected_data, currentSelection)
    );
  };

  const approveWithSelectedChanges = () => applySelectedChanges('approve');
  const reapproveWithSelectedChanges = () => applySelectedChanges('reapprove');

  useEffect(() => {
    if (!isOpen || isScanning || results.length === 0 || isBusy) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'SELECT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.getAttribute('contenteditable') === 'true')
      ) {
        return;
      }

      const item = results[currentWizardIndex];
      if (!item) return;

      const category = getResultCategory(item);
      const needsCorrectionApproval =
        (category === 'word_corrected' || category === 'distractors_only') &&
        Boolean(item.corrected_data);

      if (e.key === 'Enter') {
        e.preventDefault();
        if (needsCorrectionApproval) {
          approveWithSelectedChanges();
        } else {
          void handleWizardAction('confirm');
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (needsCorrectionApproval) {
          void handleWizardAction('incomplete');
        } else {
          void handleWizardAction('hold');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isOpen,
    isScanning,
    isBusy,
    results,
    currentWizardIndex,
    handleWizardAction,
    selectionsByResultId,
  ]);

  if (!isOpen) return null;

  const categoryCounts = results.reduce<Record<AutoVerifyReviewCategory, number>>(
    (acc, item) => {
      acc[getResultCategory(item)] += 1;
      return acc;
    },
    { valid: 0, distractors_only: 0, word_corrected: 0, flagged: 0 }
  );
  const resolvedCount = results.filter((item) => Boolean(decisionsByWordId[item.id])).length;
  const unresolvedSafeCount = results.filter(
    (item) => !decisionsByWordId[item.id] && isAutoVerifySafeCategory(getResultCategory(item))
  ).length;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-editorial-ink/60 backdrop-blur-sm p-2 sm:p-4" ref={modalRef}>
      <div className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg p-3.5 sm:p-6 shadow-2xl w-full max-w-5xl border border-editorial-border dark:border-editorial-darkBorder flex flex-col max-h-[95dvh] sm:max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-between sm:items-center pb-3 sm:pb-4 border-b border-editorial-border dark:border-editorial-darkBorder">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-5 h-5 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
              <h3 className="font-editorial text-base sm:text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk truncate">AI 단어 순차 검수 마법사</h3>
            </div>
            <button
              onClick={() => {
                if (isScanning) {
                  if (confirm('스캔을 중지하시겠습니까? 이미 완료된 스캔 결과는 자동 저장되어 이어서 검수할 수 있습니다.')) {
                    onStopScanning?.();
                    onClose();
                  }
                  return;
                }
                onClose();
              }}
              aria-label="닫기"
              className="sm:hidden p-1.5 text-editorial-inkMuted hover:text-editorial-ink hover:bg-editorial-surfaceLow dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk dark:hover:bg-editorial-darkSurfaceHigh rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {!isScanning && results.length > 0 && (
              <>
                {hasPersistedSession && (
                  <span className="hidden sm:inline-flex items-center gap-1 font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 px-2.5 py-1 rounded-full">
                    <Check className="h-3 w-3" />
                    자동 저장됨
                  </span>
                )}
                <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border/80 dark:border-editorial-darkBorder px-2.5 py-1 rounded-full">
                  완료 <span className="font-mono tabular-nums text-editorial-ink dark:text-editorial-darkInk">{resolvedCount} / {results.length}</span>
                </span>
                <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border/80 dark:border-editorial-darkBorder px-2.5 py-1 rounded-full">
                  카드 <span className="font-mono tabular-nums text-editorial-ink dark:text-editorial-darkInk">{currentWizardIndex + 1} / {results.length}</span>
                </span>
              </>
            )}
            <button
              onClick={() => {
                if (isScanning) {
                  if (confirm('스캔을 중지하시겠습니까? 이미 완료된 스캔 결과는 자동 저장되어 이어서 검수할 수 있습니다.')) {
                    onStopScanning?.();
                    onClose();
                  }
                  return;
                }
                onClose();
              }}
              aria-label="닫기"
              className="hidden sm:inline-flex p-1.5 text-editorial-inkMuted hover:text-editorial-ink hover:bg-editorial-surfaceLow dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk dark:hover:bg-editorial-darkSurfaceHigh rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Bar & Card Progress Strip */}
        {!isScanning && results.length > 0 && (
          <div className="py-2.5 sm:py-3 border-b border-editorial-border/80 dark:border-editorial-darkBorder space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-sans text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted mr-1">
                  전체 <span className="font-mono tabular-nums text-editorial-ink dark:text-editorial-darkInk">{results.length}</span>건
                </span>
                {(['valid', 'distractors_only', 'word_corrected', 'flagged'] as const).map((cat) => (
                  <span
                    key={cat}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 sm:px-2.5 py-0.5 ${CATEGORY_META[cat].pillClass} ${
                      categoryCounts[cat] === 0 ? 'opacity-45' : ''
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_META[cat].dotClass}`} />
                    {CATEGORY_META[cat].label}
                    <span className="font-mono tabular-nums">{categoryCounts[cat]}</span>
                  </span>
                ))}
              </div>

              {onBulkApproveSafe && unresolvedSafeCount > 0 && (
                <button
                  type="button"
                  onClick={() => void onBulkApproveSafe()}
                  disabled={isBusy}
                  className="inline-flex w-full sm:w-auto justify-center items-center gap-1.5 rounded-full bg-editorial-primary px-4 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
                >
                  {isBulkSaving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5" />
                  )}
                  안전 항목 일괄 승인 (<span className="font-mono tabular-nums">{unresolvedSafeCount}</span>건)
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {results.map((item, idx) => {
                const itemCategory = getResultCategory(item);
                const itemDecision = decisionsByWordId[item.id];
                const isActive = idx === currentWizardIndex;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentWizardIndex(idx)}
                    disabled={isBusy}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 font-sans text-xs transition-colors disabled:opacity-60 ${
                      isActive
                        ? 'border-editorial-primary bg-editorial-surface text-editorial-ink font-semibold ring-2 ring-editorial-primary/20 dark:border-editorial-darkPrimary dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:ring-editorial-darkPrimary/25'
                        : itemDecision
                          ? 'border-editorial-border/70 bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted'
                          : 'border-editorial-border bg-editorial-surface text-editorial-ink hover:border-editorial-primary/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/60'
                    }`}
                  >
                    {itemDecision ? (
                      <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <span className={`h-2 w-2 rounded-full ${CATEGORY_META[itemCategory].dotClass}`} />
                    )}
                    <span className="font-mono tabular-nums text-[11px] opacity-75">#{idx + 1}</span>
                    <span className="font-jp max-w-[84px] truncate">{item.original_data.word}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto py-3.5 sm:py-5">
          {isScanning ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-5 px-4">
              <Loader2 className="w-12 h-12 text-editorial-primary dark:text-editorial-darkPrimary animate-spin" />
              <div className="text-center space-y-1.5">
                <h4 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  AI가 단어 및 오답 데이터를 정밀 검수하는 중입니다...
                </h4>
                {scanProgress && (
                  <p className="font-mono text-sm font-semibold tabular-nums text-editorial-primary dark:text-editorial-darkPrimary">
                    {scanProgress.completed} / {scanProgress.total}개 완료
                    {scanProgress.totalChunks > 1 && (
                      <span className="ml-2 text-xs font-sans font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                        (청크 {scanProgress.currentChunk} / {scanProgress.totalChunks})
                      </span>
                    )}
                  </p>
                )}
              </div>

              {scanProgress && scanProgress.total > 0 && (
                <div className="w-full max-w-md space-y-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh">
                    <div
                      className="h-full rounded-full bg-editorial-primary transition-all duration-300 dark:bg-editorial-darkPrimary"
                      style={{
                        width: `${Math.min(100, Math.round((scanProgress.completed / scanProgress.total) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <p className="font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted max-w-md text-center leading-relaxed">
                선택한 AI 모델이 표기, 읽기, 로마자, JLPT 레벨, 한자 정보, 뜻, 활용형 및 오답의 복수 정답 가능성을 검증하고 있습니다.
              </p>

              {onStopScanning && (
                <div className="flex flex-col items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onStopScanning}
                    className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-2 font-sans text-xs font-semibold text-editorial-ink transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:hover:border-red-800 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    스캔 중지
                  </button>
                  <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    중지해도 이미 완료된 스캔 결과는 자동 저장되어 바로 검수할 수 있습니다.
                  </p>
                </div>
              )}
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-20 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              검수할 단어 데이터를 불러오지 못했거나 오류가 발생했습니다.
            </div>
          ) : (
            (() => {
              const original = currentItem.original_data;
              const corrected = currentItem.corrected_data;
              const category = getResultCategory(currentItem);
              const currentDecision = decisionsByWordId[currentItem.id];
              const isWordCorrected = category === 'word_corrected' && Boolean(corrected);
              const isDistractorsOnly = category === 'distractors_only' && Boolean(corrected);
              const isJapanese = (original.lang_code ?? 'ja') === 'ja';
              const contextSentences = Array.isArray(currentItem.context_sentences)
                ? currentItem.context_sentences
                : [];
              const isRetryingCurrent = retryingWordId === currentItem.id;
              const isBodyExpanded = expandedBodyWordId === currentItem.id;

              const changes = isWordCorrected && corrected
                ? getWordBodyFieldChanges(original, corrected)
                : null;

              const showGenderRow = !isJapanese || Boolean(original.gender) || Boolean(corrected?.gender);
              const showDeclensionsRow =
                !isJapanese ||
                hasNonEmptyObject(original.declensions) ||
                hasNonEmptyObject(corrected?.declensions);
              const primaryKoMeaning = (() => {
                const map = normalizeMeaningMap(original.meaning_ko);
                const firstKey = original.pos.find((p) => map[p]?.length) || Object.keys(map)[0];
                return firstKey ? map[firstKey]?.join(', ') : '-';
              })();

              return (
                <div className="space-y-5">
                  {/* AI 판정 라벨 및 수정 사유 */}
                  {category === 'distractors_only' && corrected ? (
                    <div className="p-4 bg-editorial-tertiaryBg/60 dark:bg-editorial-darkTertiaryBg/35 border border-editorial-border dark:border-editorial-darkBorder rounded-lg">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk font-sans font-semibold text-sm">
                          <Layers className="w-4 h-4" />
                          {original.distractors.length === 0
                            ? `본체 정상 · 오답 ${corrected.distractors.length}개 신규 추가`
                            : '본체 정상 · 오답 보완'}
                        </div>
                        {currentDecision && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-sans text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <Check className="h-3 w-3" />
                            {DECISION_LABELS[currentDecision]}
                          </span>
                        )}
                      </div>
                      <p className="font-sans text-sm text-editorial-ink/85 dark:text-editorial-darkInk/85 leading-relaxed">
                        {currentItem.reason || '단어 본체는 변경 사항이 없으며 오답 혼동 어휘만 추가·보완됩니다.'}
                      </p>
                      <p className="mt-1.5 font-sans text-xs font-semibold text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
                        상단 &ldquo;안전 항목 일괄 승인&rdquo;으로 이상 없음 카드와 함께 한 번에 저장할 수 있습니다.
                      </p>
                    </div>
                  ) : category === 'word_corrected' ? (
                    <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-sans font-semibold text-sm">
                          <AlertTriangle className="w-4 h-4" />
                          AI 판단: 본체 교정 제안 (Word Corrected)
                        </div>
                        {currentDecision && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-sans text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                            <Check className="h-3 w-3" />
                            {DECISION_LABELS[currentDecision]}
                          </span>
                        )}
                      </div>
                      <p className="font-sans text-sm text-amber-800/90 dark:text-amber-200 leading-relaxed font-medium">
                        {currentItem.reason || '단어 본체 정보 또는 오답 리스트에 개선안이 있습니다.'}
                      </p>
                      <p className="mt-2 font-sans text-xs font-semibold text-amber-800 dark:text-amber-300">
                        체크된 변경만 승인완료 시 DB에 반영됩니다. 체크를 해제하면 기존 값이 유지됩니다.
                      </p>
                    </div>
                  ) : category === 'flagged' ? (
                    <div className="p-4 bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 rounded-lg">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                        <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-sans font-semibold text-sm">
                          <AlertTriangle className="w-4 h-4" />
                          AI 판단: 주의 요망 (Flagged)
                        </div>
                        <div className="flex items-center gap-2">
                          {currentDecision && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
                              <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              {DECISION_LABELS[currentDecision]}
                            </span>
                          )}
                          {onRetryItem && (
                            <button
                              type="button"
                              onClick={() => void onRetryItem(currentItem.id)}
                              disabled={isBusy}
                              className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-editorial-surface px-3 py-1 font-sans text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-editorial-darkSurface dark:text-red-300 dark:hover:bg-red-950/50"
                            >
                              {isRetryingCurrent ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCw className="h-3.5 w-3.5" />
                              )}
                              이 카드만 재스캔
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="font-sans text-sm text-red-700 dark:text-red-200 leading-relaxed font-medium">
                        {currentItem.reason || '수동 확인이 필요한 오류가 감지되었습니다.'}
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-lg">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-sans font-semibold text-sm">
                          <CheckCircle2 className="w-4 h-4" />
                          AI 판단: 이상 없음 (Valid)
                        </div>
                        {currentDecision && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-editorial-surface px-2.5 py-0.5 font-sans text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-editorial-darkSurface dark:text-emerald-300">
                            <Check className="h-3 w-3" />
                            {DECISION_LABELS[currentDecision]}
                          </span>
                        )}
                      </div>
                      {currentItem.status === 'corrected' && (
                        <p className="mt-1.5 font-sans text-xs text-emerald-800/80 dark:text-emerald-200/80">
                          실제 단어 본체 및 오답 변경 사항이 없어 &lsquo;이상 없음&rsquo;으로 분류되었습니다.
                        </p>
                      )}
                    </div>
                  )}

                  {/* 연결 예문 문맥 */}
                  {contextSentences.length > 0 && (
                    <div className="rounded-lg border border-editorial-border bg-editorial-tertiaryBg/35 p-3.5 dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/25">
                      <span className="font-sans text-xs font-semibold text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk block mb-2">
                        연결 예문 문맥 (<span className="font-mono tabular-nums">{contextSentences.length}</span>개)
                      </span>
                      <div className="space-y-1.5">
                        {contextSentences.map((ctx, idx) => (
                          <div key={idx} className="font-sans text-sm">
                            <p className="font-jp font-semibold text-editorial-ink dark:text-editorial-darkInk">
                              {ctx.sentence}
                              {ctx.used_as && (
                                <span className="ml-2 rounded-full border border-editorial-border/80 bg-editorial-surface px-2 py-0.5 font-jp text-[11px] font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted">
                                  {ctx.used_as}
                                </span>
                              )}
                            </p>
                            {ctx.translation && (
                              <p className="text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-0.5">
                                {ctx.translation}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {isDistractorsOnly && corrected ? (
                    <div className="space-y-4">
                      {/* Compact word body summary strip with collapsible toggle */}
                      <div className="rounded-lg border border-editorial-border bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 px-3 py-2.5 sm:px-4 sm:py-3">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
                            <span className="font-jp text-lg font-bold text-editorial-ink dark:text-editorial-darkInk">
                              {original.word}
                            </span>
                            {normalizeOptionalText(original.reading) && (
                              <span className="font-jp text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                                {normalizeOptionalText(original.reading)}
                              </span>
                            )}
                            {normalizeOptionalText(original.romaji) && (
                              <span className="font-mono text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                                {normalizeOptionalText(original.romaji)}
                              </span>
                            )}
                            <span className="rounded-full border border-editorial-border bg-editorial-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk">
                              {normalizeOptionalText(original.jlpt_level) || '미지정'} · {formatDifficulty(original.difficulty || 1)}
                            </span>
                            <span className="rounded border border-editorial-border/80 bg-editorial-surface px-2 py-0.5 font-sans text-[11px] font-semibold text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                              {original.pos.map(formatPOS).join(', ') || '-'}
                            </span>
                            <span className="font-sans text-sm font-medium text-editorial-ink dark:text-editorial-darkInk truncate max-w-full sm:max-w-xs">
                              {primaryKoMeaning}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedBodyWordId((prev) =>
                                prev === currentItem.id ? null : currentItem.id
                              )
                            }
                            className="inline-flex w-full sm:w-auto justify-center shrink-0 items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                          >
                            {isBodyExpanded ? (
                              <>
                                단어 본체 접기
                                <ChevronUp className="h-3.5 w-3.5" />
                              </>
                            ) : (
                              <>
                                단어 본체 전체 보기
                                <ChevronDown className="h-3.5 w-3.5" />
                              </>
                            )}
                          </button>
                        </div>

                        {isBodyExpanded && (
                          <div className="border-t border-editorial-border px-4 py-4 dark:border-editorial-darkBorder">
                            <WordBodyReadOnlySection
                              original={original}
                              showGenderRow={showGenderRow}
                            />
                          </div>
                        )}
                      </div>

                      <DistractorComparisonGrid
                        originalDistractors={original.distractors}
                        correctedDistractors={corrected.distractors}
                        currentSelection={currentSelection}
                        onToggleDistractor={setCurrentDistractorSelection}
                      />
                    </div>
                  ) : isWordCorrected && corrected && changes ? (
                    <div className="space-y-6">
                      {/* 단어 기본 정보 항목별 비교 */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <ComparisonFieldCard
                          label="단어 원형"
                          changed={changes.word}
                          originalDisplay={original.word}
                          correctedDisplay={corrected.word}
                          valueClassName="font-jp text-sm"
                          checked={currentSelection?.word}
                          onCheckedChange={(checked) => setCurrentSelectionValue('word', checked)}
                        />
                        <ComparisonFieldCard
                          label="품사"
                          changed={changes.pos}
                          originalDisplay={original.pos.map(formatPOS).join(', ') || '-'}
                          correctedDisplay={corrected.pos.map(formatPOS).join(', ') || '-'}
                          checked={currentSelection?.pos}
                          onCheckedChange={(checked) => setCurrentSelectionValue('pos', checked)}
                        />
                        <ComparisonFieldCard
                          label="읽기 (후리가나)"
                          changed={changes.reading}
                          originalDisplay={normalizeOptionalText(original.reading) || '없음'}
                          correctedDisplay={normalizeOptionalText(corrected.reading) || '없음'}
                          valueClassName="font-jp text-sm"
                          checked={currentSelection?.reading}
                          onCheckedChange={(checked) => setCurrentSelectionValue('reading', checked)}
                        />
                        <ComparisonFieldCard
                          label="로마자"
                          changed={changes.romaji}
                          originalDisplay={normalizeOptionalText(original.romaji) || '없음'}
                          correctedDisplay={normalizeOptionalText(corrected.romaji) || '없음'}
                          valueClassName="font-mono text-sm"
                          checked={currentSelection?.romaji}
                          onCheckedChange={(checked) => setCurrentSelectionValue('romaji', checked)}
                        />
                        <ComparisonFieldCard
                          label="JLPT 레벨"
                          changed={changes.jlpt_level}
                          originalDisplay={normalizeOptionalText(original.jlpt_level) || '미지정'}
                          correctedDisplay={normalizeOptionalText(corrected.jlpt_level) || '미지정'}
                          valueClassName="font-mono text-sm"
                          checked={currentSelection?.jlpt_level}
                          onCheckedChange={(checked) => setCurrentSelectionValue('jlpt_level', checked)}
                        />
                        <ComparisonFieldCard
                          label="난이도"
                          changed={changes.difficulty}
                          originalDisplay={formatDifficulty(original.difficulty || 1)}
                          correctedDisplay={formatDifficulty(corrected.difficulty || original.difficulty || 1)}
                          checked={currentSelection?.difficulty}
                          onCheckedChange={(checked) => setCurrentSelectionValue('difficulty', checked)}
                        />
                        {showGenderRow && (
                          <ComparisonFieldCard
                            label="성별"
                            changed={changes.gender}
                            originalDisplay={original.gender || '없음'}
                            correctedDisplay={corrected.gender || '없음'}
                            checked={currentSelection?.gender}
                            onCheckedChange={(checked) => setCurrentSelectionValue('gender', checked)}
                          />
                        )}
                      </div>

                      {/* 뜻 비교 */}
                      <div className="space-y-4">
                        <div
                          className={`p-3 rounded-lg border space-y-2 ${
                            changes.meaning_ko
                              ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
                              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-editorial-border/80 dark:border-editorial-darkBorder'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold">한국어 뜻</span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {changes.meaning_ko && currentSelection && (
                                <ApplyChangeToggle
                                  checked={currentSelection.meaning_ko}
                                  onChange={(checked) => setCurrentSelectionValue('meaning_ko', checked)}
                                />
                              )}
                              <span
                                className={`font-sans text-xs font-semibold px-2 py-0.5 rounded-full border ${
                                  changes.meaning_ko
                                    ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'border-transparent text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                                }`}
                              >
                                {changes.meaning_ko ? '교정됨' : '유지'}
                              </span>
                            </div>
                          </div>
                          <div>
                            {changes.meaning_ko ? (
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div>
                                  <span className="font-sans text-xs font-semibold text-red-600 dark:text-red-300">기존</span>
                                  <MeaningByPos meaning={original.meaning_ko} pos={original.pos} tone="removed" />
                                </div>
                                <div>
                                  <span className="font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-300">AI 교정안</span>
                                  <MeaningByPos meaning={corrected.meaning_ko} pos={corrected.pos} tone="added" />
                                </div>
                              </div>
                            ) : (
                              <MeaningByPos meaning={original.meaning_ko} pos={original.pos} />
                            )}
                          </div>
                        </div>

                        <div
                          className={`p-3 rounded-lg border space-y-2 ${
                            changes.meaning_en
                              ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
                              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-editorial-border/80 dark:border-editorial-darkBorder'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold">영어 뜻</span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              {changes.meaning_en && currentSelection && (
                                <ApplyChangeToggle
                                  checked={currentSelection.meaning_en}
                                  onChange={(checked) => setCurrentSelectionValue('meaning_en', checked)}
                                />
                              )}
                              <span
                                className={`font-sans text-xs font-semibold px-2 py-0.5 rounded-full border ${
                                  changes.meaning_en
                                    ? 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'border-transparent text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                                }`}
                              >
                                {changes.meaning_en ? '교정됨' : '유지'}
                              </span>
                            </div>
                          </div>
                          <div>
                            {changes.meaning_en ? (
                              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                                <div>
                                  <span className="font-sans text-xs font-semibold text-red-600 dark:text-red-300">기존</span>
                                  <MeaningByPos meaning={original.meaning_en} pos={original.pos} tone="removed" />
                                </div>
                                <div>
                                  <span className="font-sans text-xs font-semibold text-emerald-700 dark:text-emerald-300">AI 교정안</span>
                                  <MeaningByPos meaning={corrected.meaning_en} pos={corrected.pos} tone="added" />
                                </div>
                              </div>
                            ) : (
                              <MeaningByPos meaning={original.meaning_en} pos={original.pos} />
                            )}
                          </div>
                        </div>
                      </div>

                      {(changes.kanji_info || (showDeclensionsRow && changes.declensions) || changes.conjugations) && (
                        <div className="space-y-4">
                          <div>
                            <h4 className="font-editorial text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">한자 및 활용 정보</h4>
                            <p className="mt-1 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                              AI가 변경한 항목만 표시됩니다. 체크된 정보만 승인 시 저장됩니다.
                            </p>
                          </div>
                          {changes.kanji_info && (
                            <GrammarChangeComparison
                              label="한자 정보 (Kanji Info)"
                              original={original.kanji_info}
                              corrected={corrected.kanji_info}
                              checked={currentSelection?.kanji_info}
                              onCheckedChange={(checked) => setCurrentSelectionValue('kanji_info', checked)}
                            />
                          )}
                          {showDeclensionsRow && changes.declensions && (
                            <GrammarChangeComparison
                              label="성·수 변화 (Declensions)"
                              original={original.declensions}
                              corrected={corrected.declensions}
                              checked={currentSelection?.declensions}
                              onCheckedChange={(checked) => setCurrentSelectionValue('declensions', checked)}
                            />
                          )}
                          {changes.conjugations && (
                            <GrammarChangeComparison
                              label="활용형 (Conjugations)"
                              original={original.conjugations}
                              corrected={corrected.conjugations}
                              checked={currentSelection?.conjugations}
                              onCheckedChange={(checked) => setCurrentSelectionValue('conjugations', checked)}
                            />
                          )}
                        </div>
                      )}

                      {/* 오답 리스트 비교 */}
                      <DistractorComparisonGrid
                        originalDistractors={original.distractors}
                        correctedDistractors={corrected.distractors}
                        currentSelection={currentSelection}
                        onToggleDistractor={setCurrentDistractorSelection}
                      />
                    </div>
                  ) : (
                    /* Case B: 이상 없음 / 주의 요망 */
                    <div className="bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow p-3.5 sm:p-5 rounded-lg border border-editorial-border dark:border-editorial-darkBorder space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <WordBodyReadOnlySection
                          original={original}
                          showGenderRow={showGenderRow}
                        />

                        <div className="space-y-4">
                          <h4 className="font-editorial text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk pb-1.5 border-b border-editorial-border dark:border-editorial-darkBorder">
                            오답 혼동 어휘 (<span className="font-mono tabular-nums">{original.distractors.length}</span>개)
                          </h4>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {original.distractors.map((d: any, idx: number) => (
                              <div
                                key={idx}
                                className="p-3 border border-editorial-border dark:border-editorial-darkBorder bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg text-sm leading-relaxed"
                              >
                                <div className="font-jp font-bold text-editorial-ink dark:text-editorial-darkInk">{d.word}</div>
                                <div className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs mt-0.5">한글: {d.meaning_ko || '-'}</div>
                                <div className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted text-xs">영어: {d.meaning_en || '-'}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </div>

        {/* Modal Footer (Action Buttons) */}
        {!isScanning && results.length > 0 && (
          <div className="pt-3 sm:pt-4 border-t border-editorial-border dark:border-editorial-darkBorder flex flex-col gap-2 sm:gap-3 sm:flex-row sm:justify-between sm:items-center">
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button
                disabled={currentWizardIndex === 0 || isBusy}
                onClick={() => setCurrentWizardIndex((prev) => prev - 1)}
                className="justify-center px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted font-sans text-xs sm:text-sm font-semibold hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 flex items-center gap-1 transition-colors dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                <ChevronLeft className="w-4 h-4" />
                이전 카드
              </button>
              <button
                disabled={currentWizardIndex === results.length - 1 || isBusy}
                onClick={() => setCurrentWizardIndex((prev) => prev + 1)}
                className="justify-center px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted font-sans text-xs sm:text-sm font-semibold hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 flex items-center gap-1 transition-colors dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                다음 카드
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
              {(() => {
                  const category = getResultCategory(currentItem);
                  const needsCorrectionApproval =
                    (category === 'word_corrected' || category === 'distractors_only') &&
                    Boolean(currentItem.corrected_data);

                  if (needsCorrectionApproval) {
                    return (
                      <>
                        <button
                          onClick={() => handleWizardAction('incomplete')}
                          disabled={isBusy}
                          className="justify-center px-3 py-2 sm:px-4 rounded-full border border-editorial-border bg-editorial-surfaceLow hover:bg-editorial-surfaceMid text-editorial-ink font-sans text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                        >
                          미완료
                        </button>
                        <button
                          onClick={() => handleWizardAction('reject')}
                          disabled={isBusy}
                          className="justify-center px-3 py-2 sm:px-4 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-sans text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
                        >
                          반려완료
                        </button>
                        <button
                          onClick={reapproveWithSelectedChanges}
                          disabled={isBusy}
                          className="justify-center px-3 py-2 sm:px-4 rounded-full bg-editorial-secondaryBg hover:opacity-90 text-editorial-secondaryInk font-sans text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk"
                        >
                          승인재검수
                        </button>
                        <button
                          onClick={approveWithSelectedChanges}
                          disabled={isBusy}
                          className="justify-center px-3 py-2 sm:px-5 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover text-white font-sans text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
                        >
                          승인완료
                        </button>
                      </>
                    );
                  } else {
                    return (
                      <>
                        <button
                          onClick={() => handleWizardAction('hold')}
                          disabled={isBusy}
                          className="justify-center px-3 py-2 sm:px-5 rounded-full border border-editorial-border bg-editorial-surfaceLow hover:bg-editorial-surfaceMid text-editorial-ink font-sans text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                        >
                          보류
                        </button>
                        <button
                          onClick={() => handleWizardAction('confirm')}
                          disabled={isBusy}
                          className="justify-center px-3 py-2 sm:px-5 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover text-white font-sans text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
                        >
                          확인
                        </button>
                      </>
                    );
                  }
                })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
