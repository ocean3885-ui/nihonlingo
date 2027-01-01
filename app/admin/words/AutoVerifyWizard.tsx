'use client';

import { useEffect, useRef, useState } from 'react';
import { X, Sparkles, AlertTriangle, CheckCircle2, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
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
  reason: string;
  context_sentences?: ContextSentence[];
  original_data: WordData;
  corrected_data: WordData | null;
}

interface AutoVerifyWizardProps {
  isOpen: boolean;
  onClose: () => void;
  isScanning: boolean;
  results: AutoVerifyResult[];
  currentWizardIndex: number;
  setCurrentWizardIndex: React.Dispatch<React.SetStateAction<number>>;
  handleWizardAction: (
    action: 'approve' | 'reapprove' | 'confirm' | 'reject' | 'incomplete' | 'hold',
    selectedCorrection?: WordData
  ) => Promise<void>;
  loading: boolean;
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

function normalizeMeaningMap(meaning: unknown): Record<string, string[]> {
  if (!meaning) return {};

  if (typeof meaning === 'string') {
    try {
      return normalizeMeaningMap(JSON.parse(meaning));
    } catch {
      return { meaning: [meaning] };
    }
  }

  if (typeof meaning !== 'object' || Array.isArray(meaning)) return {};

  return Object.fromEntries(
    Object.entries(meaning as Record<string, unknown>).map(([pos, value]) => {
      const meanings = Array.isArray(value) ? value : [value];
      return [
        pos,
        meanings
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim()),
      ];
    })
  );
}

function getMeaningSignature(meaning: unknown): string {
  const normalized = normalizeMeaningMap(meaning);
  return JSON.stringify(
    Object.fromEntries(
      Object.entries(normalized)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([pos, meanings]) => [pos, meanings])
    )
  );
}

function normalizeOptionalText(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function areWordDataFieldsChanged(original: WordData, corrected: WordData) {
  return {
    word: original.word !== corrected.word,
    reading: normalizeOptionalText(original.reading) !== normalizeOptionalText(corrected.reading),
    romaji: normalizeOptionalText(original.romaji).toLowerCase() !== normalizeOptionalText(corrected.romaji).toLowerCase(),
    jlpt_level: normalizeOptionalText(original.jlpt_level).toUpperCase() !== normalizeOptionalText(corrected.jlpt_level).toUpperCase(),
    kanji_info: isGrammarChanged(original.kanji_info, corrected.kanji_info),
    pos: original.pos.join(', ') !== corrected.pos.join(', '),
    gender: original.gender !== corrected.gender,
    difficulty: (original.difficulty || 1) !== (corrected.difficulty || original.difficulty || 1),
    meaning_ko: getMeaningSignature(original.meaning_ko) !== getMeaningSignature(corrected.meaning_ko),
    meaning_en: getMeaningSignature(original.meaning_en) !== getMeaningSignature(corrected.meaning_en),
    declensions: isGrammarChanged(original.declensions, corrected.declensions),
    conjugations: isGrammarChanged(original.conjugations, corrected.conjugations),
  };
}

function isDistractorChanged(original: DistractorData | undefined, corrected: DistractorData) {
  if (!original) return true;
  return (
    corrected.word !== original.word ||
    corrected.meaning_ko !== original.meaning_ko ||
    corrected.meaning_en !== original.meaning_en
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

  const changes = areWordDataFieldsChanged(original, corrected);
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

function normalizeGrammarValue(value: unknown): unknown {
  if (value === null || value === undefined) return {};
  if (Array.isArray(value)) return value.map(normalizeGrammarValue);
  if (typeof value !== 'object') return value;

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, item]) => [key, normalizeGrammarValue(item)])
  );
}

function isGrammarChanged(original: unknown, corrected: unknown): boolean {
  return JSON.stringify(normalizeGrammarValue(original)) !== JSON.stringify(normalizeGrammarValue(corrected));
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
      className={`p-3 rounded-lg border flex justify-between items-center gap-2 ${
        changed
          ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
          : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-editorial-border/80 dark:border-editorial-darkBorder'
      }`}
    >
      <div className="min-w-0">
        <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block">{label}</span>
        {changed ? (
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <span className={`${valueClassName} line-through text-red-600 dark:text-red-300 font-medium break-all`}>{originalDisplay}</span>
            <span className="text-editorial-inkMuted/60 text-sm">→</span>
            <span className={`${valueClassName} font-semibold text-emerald-700 dark:text-emerald-300 break-all`}>{correctedDisplay}</span>
          </div>
        ) : (
          <span className={`${valueClassName} font-semibold text-editorial-ink dark:text-editorial-darkInk mt-1 block break-all`}>
            {originalDisplay}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">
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
}: AutoVerifyWizardProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [selectionsByResultId, setSelectionsByResultId] = useState<Record<number, ChangeSelection>>({});

  const currentItem = results[currentWizardIndex];

  useEffect(() => {
    if (!currentItem || !currentItem.corrected_data) return;
    setSelectionsByResultId((current) => {
      if (current[currentItem.id]) return current;
      return {
        ...current,
        [currentItem.id]: buildDefaultSelection(currentItem),
      };
    });
  }, [currentItem]);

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
    if (!isOpen || isScanning || results.length === 0) return;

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

      const isCorrected = item.status === 'corrected' && item.corrected_data;

      if (e.key === 'Enter') {
        e.preventDefault();
        if (isCorrected) {
          approveWithSelectedChanges();
        } else {
          void handleWizardAction('confirm');
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (isCorrected) {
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
  }, [isOpen, isScanning, results, currentWizardIndex, handleWizardAction, selectionsByResultId]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-editorial-ink/60 backdrop-blur-sm p-4" ref={modalRef}>
      <div className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg p-6 shadow-2xl w-full max-w-5xl border border-editorial-border dark:border-editorial-darkBorder flex flex-col max-h-[90vh]">
        
        {/* Modal Header */}
        <div className="flex justify-between items-center pb-4 border-b border-editorial-border dark:border-editorial-darkBorder">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-editorial-primary dark:text-editorial-darkPrimary" />
            <h3 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">AI 단어 순차 검수 마법사</h3>
          </div>
          <div className="flex items-center gap-4">
            {!isScanning && results.length > 0 && (
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border/80 dark:border-editorial-darkBorder px-3 py-1 rounded-full">
                카드 <span className="font-mono tabular-nums text-editorial-ink dark:text-editorial-darkInk">{currentWizardIndex + 1} / {results.length}</span>
              </span>
            )}
            <button
              onClick={() => {
                if (confirm('검수를 중단하시겠습니까? 지금까지 반영한 내역은 DB에 보존됩니다.')) {
                  onClose();
                }
              }}
              className="p-1.5 text-editorial-inkMuted hover:text-editorial-ink hover:bg-editorial-surfaceLow dark:text-editorial-darkInkMuted dark:hover:text-editorial-darkInk dark:hover:bg-editorial-darkSurfaceHigh rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto py-6">
          {isScanning ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-4">
              <Loader2 className="w-12 h-12 text-editorial-primary dark:text-editorial-darkPrimary animate-spin" />
              <h4 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                AI가 단어 및 오답 데이터를 정밀 검수하는 중입니다...
              </h4>
              <p className="font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted max-w-md text-center leading-relaxed">
                선택한 AI 모델이 표기, 읽기, 로마자, JLPT 레벨, 한자 정보, 뜻, 활용형 및 오답의 복수 정답 가능성을 검증하고 있습니다. 잠시만 기다려주세요.
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-20 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              검수할 단어 데이터를 불러오지 못했거나 오류가 발생했습니다.
            </div>
          ) : (
            (() => {
              const original = currentItem.original_data;
              const corrected = currentItem.corrected_data;
              const isCorrected = currentItem.status === 'corrected' && corrected;
              const isJapanese = (original.lang_code ?? 'ja') === 'ja';
              const contextSentences = Array.isArray(currentItem.context_sentences)
                ? currentItem.context_sentences
                : [];

              const changes = isCorrected
                ? areWordDataFieldsChanged(original, corrected)
                : null;

              const showGenderRow = !isJapanese || Boolean(original.gender) || Boolean(corrected?.gender);
              const showDeclensionsRow =
                !isJapanese ||
                hasNonEmptyObject(original.declensions) ||
                hasNonEmptyObject(corrected?.declensions);
              const kanjiEntries = Object.entries(original.kanji_info || {});
              const originalConjugations = Object.entries(original.conjugations || {}).filter(
                ([, value]) => typeof value === 'string' && value.trim().length > 0
              );

              return (
                <div className="space-y-6">
                  {/* AI 판정 라벨 및 수정 사유 */}
                  {currentItem.status === 'corrected' ? (
                    <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg">
                      <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-sans font-semibold text-sm mb-1">
                        <AlertTriangle className="w-4 h-4" />
                        AI 판단: 교정 제안 (Corrected)
                      </div>
                      <p className="font-sans text-sm text-amber-800/90 dark:text-amber-200 leading-relaxed font-medium">
                        {currentItem.reason || '단어 정보 또는 오답 리스트에 개선안이 있습니다.'}
                      </p>
                      <p className="mt-2 font-sans text-xs font-semibold text-amber-800 dark:text-amber-300">
                        체크된 변경만 승인완료 시 DB에 반영됩니다. 체크를 해제하면 기존 값이 유지됩니다.
                      </p>
                    </div>
                  ) : currentItem.status === 'flagged' ? (
                    <div className="p-4 bg-red-50 dark:bg-red-950/25 border border-red-200 dark:border-red-900/50 rounded-lg">
                      <div className="flex items-center gap-2 text-red-700 dark:text-red-300 font-sans font-semibold text-sm mb-1">
                        <AlertTriangle className="w-4 h-4" />
                        AI 판단: 주의 요망 (Flagged)
                      </div>
                      <p className="font-sans text-sm text-red-700 dark:text-red-200 leading-relaxed font-medium">
                        {currentItem.reason || '수동 확인이 필요한 오류가 감지되었습니다.'}
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-lg">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-sans font-semibold text-sm">
                        <CheckCircle2 className="w-4 h-4" />
                        AI 판단: 이상 없음 (Valid)
                      </div>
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

                  {isCorrected && changes ? (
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
                          className={`p-3 rounded-lg border flex justify-between items-center ${
                            changes.meaning_ko
                              ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
                              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-editorial-border/80 dark:border-editorial-darkBorder'
                          }`}
                        >
                          <div className="flex-1">
                            <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block">한국어 뜻</span>
                            {changes.meaning_ko ? (
                              <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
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
                          <div className="ml-2 flex items-center gap-2">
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

                        <div
                          className={`p-3 rounded-lg border flex justify-between items-center ${
                            changes.meaning_en
                              ? 'bg-amber-50/40 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
                              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow border-editorial-border/80 dark:border-editorial-darkBorder'
                          }`}
                        >
                          <div className="flex-1">
                            <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block">영어 뜻</span>
                            {changes.meaning_en ? (
                              <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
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
                          <div className="ml-2 flex items-center gap-2">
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
                      <div className="space-y-3">
                        <div>
                          <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block">
                            오답 혼동 어휘 (<span className="font-mono tabular-nums">{corrected.distractors.length}</span>개) 검수 비교
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {corrected.distractors.map((corrDist: any, idx: number) => {
                            const origDist = original.distractors[idx] || { word: '', meaning_ko: '', meaning_en: '' };
                            const isDistWordChanged = corrDist.word !== origDist.word;
                            const isDistKoChanged = corrDist.meaning_ko !== origDist.meaning_ko;
                            const isDistEnChanged = corrDist.meaning_en !== origDist.meaning_en;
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
                                        checked={!original.distractors[idx] || currentSelection.distractors[idx]}
                                        disabled={!original.distractors[idx]}
                                        onChange={(checked) => setCurrentDistractorSelection(idx, checked)}
                                      />
                                    )}
                                    <span
                                      className={`font-sans text-xs font-semibold px-2 py-0.5 rounded-full border ${
                                        hasAnyChanged
                                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                                          : 'border-editorial-border/80 bg-editorial-surface text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                                      }`}
                                    >
                                      {hasAnyChanged ? (original.distractors[idx] ? '교체됨' : '신규') : '유지'}
                                    </span>
                                  </div>
                                </div>

                                <div className="mt-2 space-y-1.5">
                                  <div>
                                    <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted block font-semibold">오답 단어</span>
                                    {isDistWordChanged ? (
                                      <div className="flex items-center gap-1.5 font-jp text-sm font-semibold">
                                        <span className="line-through text-red-600 dark:text-red-300">{origDist.word || '없음'}</span>
                                        <span className="text-editorial-inkMuted/60">→</span>
                                        <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                                          {corrDist.word}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="font-jp font-semibold text-editorial-ink dark:text-editorial-darkInk">
                                        {corrDist.word}
                                      </span>
                                    )}
                                  </div>

                                  <div>
                                    <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted block font-semibold">한국어 뜻</span>
                                    {isDistKoChanged ? (
                                      <div className="flex items-center gap-1.5 font-sans text-sm">
                                        <span className="line-through text-red-600 dark:text-red-300">
                                          {origDist.meaning_ko || '없음'}
                                        </span>
                                        <span className="text-editorial-inkMuted/60">→</span>
                                        <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                                          {corrDist.meaning_ko}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-editorial-ink dark:text-editorial-darkInk">
                                        {corrDist.meaning_ko || '-'}
                                      </span>
                                    )}
                                  </div>

                                  <div>
                                    <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted block font-semibold">영어 뜻</span>
                                    {isDistEnChanged ? (
                                      <div className="flex items-center gap-1.5 font-sans text-sm">
                                        <span className="line-through text-red-600 dark:text-red-300">
                                          {origDist.meaning_en || '없음'}
                                        </span>
                                        <span className="text-editorial-inkMuted/60">→</span>
                                        <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                                          {corrDist.meaning_en}
                                        </span>
                                      </div>
                                    ) : (
                                      <span className="text-editorial-inkMuted dark:text-editorial-darkInkMuted">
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
                    </div>
                  ) : (
                    /* Case B: 이상 없음 / 주의 요망 */
                    <div className="bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceLow p-5 rounded-lg border border-editorial-border dark:border-editorial-darkBorder space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-4">
                          <h4 className="font-editorial text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk pb-1.5 border-b border-editorial-border dark:border-editorial-darkBorder">
                            단어 기본 정보
                          </h4>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">
                                단어 원형
                              </span>
                              <p className="font-jp text-lg font-bold text-editorial-ink dark:text-editorial-darkInk">{original.word}</p>
                            </div>
                            <div>
                              <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">품사</span>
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
                              <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted font-semibold block mb-1">성별</span>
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
                                      {[info?.meaning_ko, info?.meaning_en, info?.onyomi && `음:${info.onyomi}`, info?.kunyomi && `훈:${info.kunyomi}`]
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
                              <div className="grid grid-cols-2 gap-1.5">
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
          <div className="pt-4 border-t border-editorial-border dark:border-editorial-darkBorder flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-center">
            <div className="flex gap-2">
              <button
                disabled={currentWizardIndex === 0 || loading}
                onClick={() => setCurrentWizardIndex((prev) => prev - 1)}
                className="px-4 py-2 rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted font-sans text-sm font-semibold hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 flex items-center gap-1 transition-colors dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                <ChevronLeft className="w-4 h-4" />
                이전 카드
              </button>
              <button
                disabled={currentWizardIndex === results.length - 1 || loading}
                onClick={() => setCurrentWizardIndex((prev) => prev + 1)}
                className="px-4 py-2 rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted font-sans text-sm font-semibold hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 flex items-center gap-1 transition-colors dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                다음 카드
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(() => {
                  const isCorrected = currentItem.status === 'corrected' && currentItem.corrected_data;

                  if (isCorrected) {
                    return (
                      <>
                        <button
                          onClick={() => handleWizardAction('incomplete')}
                          disabled={loading}
                          className="px-4 py-2 rounded-full border border-editorial-border bg-editorial-surfaceLow hover:bg-editorial-surfaceMid text-editorial-ink font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                        >
                          미완료
                        </button>
                        <button
                          onClick={() => handleWizardAction('reject')}
                          disabled={loading}
                          className="px-4 py-2 rounded-full border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300 dark:hover:bg-amber-950/60"
                        >
                          반려완료
                        </button>
                        <button
                          onClick={reapproveWithSelectedChanges}
                          disabled={loading}
                          className="px-4 py-2 rounded-full bg-editorial-secondaryBg hover:opacity-90 text-editorial-secondaryInk font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk"
                        >
                          승인재검수
                        </button>
                        <button
                          onClick={approveWithSelectedChanges}
                          disabled={loading}
                          className="px-5 py-2 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover text-white font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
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
                          disabled={loading}
                          className="px-5 py-2 rounded-full border border-editorial-border bg-editorial-surfaceLow hover:bg-editorial-surfaceMid text-editorial-ink font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                        >
                          보류
                        </button>
                        <button
                          onClick={() => handleWizardAction('confirm')}
                          disabled={loading}
                          className="px-5 py-2 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover text-white font-sans text-sm font-semibold transition-colors disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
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
