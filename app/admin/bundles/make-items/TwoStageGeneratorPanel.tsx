'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  RotateCw,
  Save,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { JapaneseText } from '@/components/japanese/JapaneseText';
import { bundleLevelOptions, getBundleLevelDisplay } from '@/lib/bundle-level';
import {
  DEFAULT_STAGE1_PROMPT_TEMPLATE,
  DEFAULT_STAGE1_SENTENCE_COUNT,
  DEFAULT_STAGE2_PROMPT_TEMPLATE,
  toDraftPayloadFromStage2,
  validateAndAuditStage2Items,
  type BundleGenerationFormat,
  type SpeakerGender,
  type Stage1ContentResult,
  type Stage1Item,
  type Stage2ProcessedItem,
  type Stage2ProcessedResult,
} from '@/lib/admin/bundle-items-pipeline';
import type { BundleGenerationPayload } from '@/lib/supabase/services/bundle-generation-drafts';
import Stage1PromptManagerModal, { type Stage1PromptPreset } from './Stage1PromptManagerModal';
import Stage2PromptModal from './Stage2PromptModal';

type ModelProvider = 'chatgpt' | 'gemini' | 'deepseek';

const MODEL_OPTIONS: Array<{ id: ModelProvider; label: string; hint: string }> = [
  { id: 'chatgpt', label: 'ChatGPT', hint: '균형·정밀' },
  { id: 'gemini', label: 'Gemini', hint: '빠른 가공' },
  { id: 'deepseek', label: 'DeepSeek', hint: '경제적' },
];

interface TwoStageGeneratorPanelProps {
  categoryId: string;
  categoryName: string;
  underusedWords: string[];
  overusedWords: string[];
  existingSentences: Set<string>;
  onPreferredLevelChange?: (level: number | 'auto') => void;
  onSaveDraft: (payload: BundleGenerationPayload, openAfterSave: boolean) => Promise<void>;
}

export default function TwoStageGeneratorPanel({
  categoryId,
  categoryName,
  underusedWords,
  overusedWords,
  existingSentences,
  onPreferredLevelChange,
  onSaveDraft,
}: TwoStageGeneratorPanelProps) {
  const [format, setFormat] = useState<BundleGenerationFormat>('auto');
  const [preferredLevel, setPreferredLevel] = useState<number | 'auto'>('auto');
  const [sentenceCount, setSentenceCount] = useState(DEFAULT_STAGE1_SENTENCE_COUNT);
  const [stage1Provider, setStage1Provider] = useState<ModelProvider>('chatgpt');
  const [stage2Provider, setStage2Provider] = useState<ModelProvider>('chatgpt');

  const [stage1Presets, setStage1Presets] = useState<Stage1PromptPreset[]>([]);
  const [selectedPresetId, setSelectedPresetId] = useState('');
  const [isLoadingPresets, setIsLoadingPresets] = useState(false);
  const [isStage1PromptModalOpen, setIsStage1PromptModalOpen] = useState(false);

  const [stage2CustomPrompt, setStage2CustomPrompt] = useState<string | null>(null);
  const [isStage2PromptModalOpen, setIsStage2PromptModalOpen] = useState(false);

  const [activePhase, setActivePhase] = useState<'setup' | 'stage1' | 'stage2'>('setup');
  const [runningStep, setRunningStep] = useState<'stage1' | 'stage2' | 'saving' | null>(null);
  const [pipelineNote, setPipelineNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [stage1Data, setStage1Data] = useState<Stage1ContentResult | null>(null);
  const [stage2Data, setStage2Data] = useState<Stage2ProcessedResult | null>(null);
  const [repairedCount, setRepairedCount] = useState(0);
  const [newVocabInput, setNewVocabInput] = useState('');
  const [editingChunkIndex, setEditingChunkIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!categoryId) {
      setStage1Presets([]);
      setSelectedPresetId('');
      return;
    }

    let cancelled = false;
    const loadPresets = async () => {
      setIsLoadingPresets(true);
      try {
        const response = await fetch(
          `/api/admin/bundles/make-items/stage1-prompts?categoryId=${encodeURIComponent(categoryId)}`
        );
        if (!response.ok) return;
        const data = await response.json();
        if (cancelled) return;
        const nextPresets: Stage1PromptPreset[] = Array.isArray(data?.presets) ? data.presets : [];
        setStage1Presets(nextPresets);
        setSelectedPresetId((current) =>
          current && nextPresets.some((p) => p.id === current) ? current : ''
        );
      } catch (err) {
        console.error('1단계 프롬프트 목록 로드 실패:', err);
      } finally {
        if (!cancelled) setIsLoadingPresets(false);
      }
    };

    void loadPresets();
    return () => {
      cancelled = true;
    };
  }, [categoryId]);

  useEffect(() => {
    let cancelled = false;
    const loadStage2Prompt = async () => {
      try {
        const response = await fetch('/api/admin/bundles/make-items/stage2-prompt');
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled) {
          setStage2CustomPrompt(typeof data?.customPrompt === 'string' ? data.customPrompt : null);
        }
      } catch (err) {
        console.error('2단계 프롬프트 로드 실패:', err);
      }
    };
    void loadStage2Prompt();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedPreset = useMemo(
    () => stage1Presets.find((preset) => preset.id === selectedPresetId) ?? null,
    [stage1Presets, selectedPresetId]
  );

  const stage1DuplicateIndexes = useMemo(() => {
    if (!stage1Data) return new Set<number>();
    const set = new Set<number>();
    stage1Data.items.forEach((item, idx) => {
      const key = item.sentence.trim().toLowerCase();
      if (key && existingSentences.has(key)) {
        set.add(idx);
      }
    });
    return set;
  }, [stage1Data, existingSentences]);

  const stage1InternalDuplicateIndexes = useMemo(() => {
    if (!stage1Data) return new Set<number>();
    const firstSeen = new Map<string, number>();
    const duplicates = new Set<number>();
    stage1Data.items.forEach((item, idx) => {
      const key = item.sentence.trim().toLowerCase();
      if (!key) return;
      if (firstSeen.has(key)) {
        duplicates.add(idx);
      } else {
        firstSeen.set(key, idx);
      }
    });
    return duplicates;
  }, [stage1Data]);

  const stage1IncompleteCount = useMemo(() => {
    if (!stage1Data) return 0;
    return stage1Data.items.filter(
      (item) =>
        !item.sentence.trim() || !item.translation.trim() || !item.translation_en.trim()
    ).length;
  }, [stage1Data]);

  const liveStage2Audit = useMemo(() => {
    if (!stage2Data) return null;
    const rawMap = new Map<number, Record<string, unknown>>();
    stage2Data.items.forEach((item, idx) => {
      rawMap.set(idx, {
        reading: item.reading,
        romaji: item.romaji,
        ruby_tokens: item.ruby_tokens,
        scramble_chunks: item.scramble_chunks,
      });
    });
    return validateAndAuditStage2Items(
      stage2Data.items.map(({ sentence, translation, translation_en, speaker }) => ({
        sentence,
        translation,
        translation_en,
        ...(speaker ? { speaker } : {}),
      })),
      rawMap
    ).integrity;
  }, [stage2Data]);

  const issuesByIndex = useMemo(() => {
    const map = new Map<number, Array<{ severity: 'error' | 'warning'; message: string }>>();
    for (const issue of liveStage2Audit?.issues || []) {
      const list = map.get(issue.index) || [];
      list.push({ severity: issue.severity, message: issue.message });
      map.set(issue.index, list);
    }
    return map;
  }, [liveStage2Audit]);

  const callStage1 = async (): Promise<Stage1ContentResult> => {
    const response = await fetch('/api/admin/bundles/make-items/generate-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoryId,
        modelProvider: stage1Provider,
        format,
        preferredLevel,
        sentenceCount,
        promptPresetId: selectedPresetId || null,
        underusedWords,
        overusedWords,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || '1단계 교육 콘텐츠 생성에 실패했습니다.');
    }
    return data.stage1 as Stage1ContentResult;
  };

  const callStage2 = async (inputStage1: Stage1ContentResult): Promise<{ processed: Stage2ProcessedResult; repairedCount: number }> => {
    const response = await fetch('/api/admin/bundles/make-items/process-items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        modelProvider: stage2Provider,
        stage1: inputStage1,
        customPrompt: stage2CustomPrompt,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || '2단계 학습 데이터 가공에 실패했습니다.');
    }
    return {
      processed: data.processed as Stage2ProcessedResult,
      repairedCount: Number(data.repairedCount || 0),
    };
  };

  const handleRunStage1Only = async () => {
    if (!categoryId) return;
    setError(null);
    setRunningStep('stage1');
    setPipelineNote('API REQUEST 1 · 주제·어휘·20개 문장·번역·흐름 검토 생성 중...');
    try {
      const nextStage1 = await callStage1();
      setStage1Data(nextStage1);
      setStage2Data(null);
      setRepairedCount(0);
      setActivePhase('stage1');
    } catch (err) {
      setError(err instanceof Error ? err.message : '1단계 생성 중 오류가 발생했습니다.');
    } finally {
      setRunningStep(null);
      setPipelineNote(null);
    }
  };

  const handleRunStage2Only = async (overrideStage1?: Stage1ContentResult) => {
    const target = overrideStage1 || stage1Data;
    if (!target) return;
    setError(null);
    setRunningStep('stage2');
    setPipelineNote('API REQUEST 2 · 히라가나 읽기·로마자·후리가나·청크 가공 및 정합성 검토 중...');
    try {
      const { processed, repairedCount: repaired } = await callStage2(target);
      setStage2Data(processed);
      setRepairedCount(repaired);
      setEditingChunkIndex(null);
      setActivePhase('stage2');
    } catch (err) {
      setError(err instanceof Error ? err.message : '2단계 가공 중 오류가 발생했습니다.');
    } finally {
      setRunningStep(null);
      setPipelineNote(null);
    }
  };

  const handleRunOneClickPipeline = async () => {
    if (!categoryId) return;
    setError(null);
    setRunningStep('stage1');
    setPipelineNote('1/2단계 · 교육 콘텐츠 생성 중...');
    try {
      const nextStage1 = await callStage1();
      setStage1Data(nextStage1);
      setStage2Data(null);
      setRepairedCount(0);
      setActivePhase('stage1');

      setRunningStep('stage2');
      setPipelineNote('2/2단계 · 읽기·로마자·후리가나·청크 가공 및 정합성 검토 중...');
      const { processed, repairedCount: repaired } = await callStage2(nextStage1);
      setStage2Data(processed);
      setRepairedCount(repaired);
      setEditingChunkIndex(null);
      setActivePhase('stage2');
    } catch (err) {
      setError(err instanceof Error ? err.message : '자동 생성 중 오류가 발생했습니다.');
    } finally {
      setRunningStep(null);
      setPipelineNote(null);
    }
  };

  const handleSave = async (openAfterSave: boolean) => {
    if (!stage2Data) return;
    setError(null);
    setRunningStep('saving');
    try {
      const payload = toDraftPayloadFromStage2({
        ...stage2Data,
        integrity: liveStage2Audit ?? stage2Data.integrity,
      }) as BundleGenerationPayload;
      await onSaveDraft(payload, openAfterSave);
      if (!openAfterSave) {
        setStage1Data(null);
        setStage2Data(null);
        setRepairedCount(0);
        setActivePhase('setup');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '대기 목록 저장에 실패했습니다.');
    } finally {
      setRunningStep(null);
    }
  };

  const updateStage1Item = (index: number, patch: Partial<Stage1Item>) => {
    setStage1Data((current) => {
      if (!current) return current;
      const nextItems = [...current.items];
      nextItems[index] = { ...nextItems[index], ...patch };
      return { ...current, items: nextItems };
    });
  };

  const removeStage1Item = (index: number) => {
    setStage1Data((current) => {
      if (!current || current.items.length <= 1) return current;
      return { ...current, items: current.items.filter((_, idx) => idx !== index) };
    });
  };

  const addStage1Item = () => {
    setStage1Data((current) => {
      if (!current) return current;
      const speaker =
        current.type === 'conversation' && current.speakers?.length
          ? current.speakers[current.items.length % current.speakers.length].key
          : undefined;
      return {
        ...current,
        items: [
          ...current.items,
          { sentence: '', translation: '', translation_en: '', ...(speaker ? { speaker } : {}) },
        ],
      };
    });
  };

  const addVocabChip = () => {
    const trimmed = newVocabInput.trim();
    if (!trimmed) return;
    setStage1Data((current) => {
      if (!current || current.target_vocabulary.includes(trimmed)) return current;
      return { ...current, target_vocabulary: [...current.target_vocabulary, trimmed] };
    });
    setNewVocabInput('');
  };

  const removeVocabChip = (word: string) => {
    setStage1Data((current) => {
      if (!current) return current;
      return {
        ...current,
        target_vocabulary: current.target_vocabulary.filter((item) => item !== word),
      };
    });
  };

  const updateStage2Item = (index: number, patch: Partial<Stage2ProcessedItem>) => {
    setStage2Data((current) => {
      if (!current) return current;
      const nextItems = [...current.items];
      nextItems[index] = { ...nextItems[index], ...patch };
      return { ...current, items: nextItems };
    });
  };

  const isBusy = runningStep !== null;

  return (
    <div className="space-y-5">
      {/* 2-Step Pipeline Progress Strip */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[
          {
            step: 1,
            title: 'API REQUEST 1 · 교육 콘텐츠',
            desc: '주제·난이도·어휘·20문장·번역·검토',
            done: Boolean(stage1Data),
            active: runningStep === 'stage1' || activePhase === 'setup' || activePhase === 'stage1',
            onClick: () => setActivePhase(stage1Data ? 'stage1' : 'setup'),
            clickable: true,
          },
          {
            step: 2,
            title: 'API REQUEST 2 · 학습 데이터',
            desc: '읽기·로마자·후리가나·청크·정합성',
            done: Boolean(stage2Data),
            active: runningStep === 'stage2' || activePhase === 'stage2',
            onClick: () => stage2Data && setActivePhase('stage2'),
            clickable: Boolean(stage2Data),
          },
          {
            step: 3,
            title: '대기 목록 저장 · 등록',
            desc: '번들 초안 저장 후 생성 화면 전달',
            done: false,
            active: runningStep === 'saving',
            onClick: () => stage2Data && setActivePhase('stage2'),
            clickable: Boolean(stage2Data),
          },
        ].map((item) => (
          <button
            key={item.step}
            type="button"
            disabled={!item.clickable || isBusy}
            onClick={item.onClick}
            className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-default ${
              item.active
                ? 'border-editorial-primary bg-editorial-secondaryBg/40 dark:border-editorial-darkPrimary dark:bg-editorial-darkSecondaryBg/30'
                : item.done
                  ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/50 dark:bg-emerald-950/20'
                  : 'border-editorial-border bg-editorial-surfaceLow/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow'
            }`}
          >
            <span
              className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold ${
                item.done
                  ? 'bg-emerald-600 text-white'
                  : item.active
                    ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                    : 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
              }`}
            >
              {item.done ? <Check className="h-3.5 w-3.5" /> : item.step}
            </span>
            <span className="min-w-0">
              <span className="block font-sans text-xs font-bold text-editorial-ink dark:text-editorial-darkInk">
                {item.title}
              </span>
              <span className="block font-sans text-[11px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {item.desc}
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* Running Progress Banner */}
      {isBusy && pipelineNote && (
        <div className="flex items-center gap-3 rounded-lg border border-editorial-primary/30 bg-editorial-secondaryBg/40 px-4 py-3 font-sans text-sm font-medium text-editorial-ink dark:border-editorial-darkPrimary/35 dark:bg-editorial-darkSecondaryBg/25 dark:text-editorial-darkInk">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-editorial-primary dark:text-editorial-darkPrimary" />
          <span>{pipelineNote}</span>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-sans text-sm font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/25 dark:text-red-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Setup Controls (always visible on setup phase, compact summary otherwise) */}
      {activePhase === 'setup' ? (
        <div className="space-y-4 rounded-lg border border-editorial-border bg-editorial-surfaceLow/60 p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:p-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <label className="block space-y-1.5">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                번들 형식
              </span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as BundleGenerationFormat)}
                disabled={isBusy}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2 font-sans text-sm font-medium text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              >
                <option value="auto">AI 자동 선택</option>
                <option value="standard">일반형 (단일 화자)</option>
                <option value="conversation">대화형 (2인 대화)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                목표 난이도
              </span>
              <select
                value={String(preferredLevel)}
                onChange={(e) => {
                  const nextLevel = e.target.value === 'auto' ? 'auto' : Number(e.target.value);
                  setPreferredLevel(nextLevel);
                  onPreferredLevelChange?.(nextLevel);
                }}
                disabled={isBusy}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2 font-sans text-sm font-medium text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              >
                <option value="auto">AI 자동 결정</option>
                {bundleLevelOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                1단계 모델 (교육 콘텐츠)
              </span>
              <select
                value={stage1Provider}
                onChange={(e) => setStage1Provider(e.target.value as ModelProvider)}
                disabled={isBusy}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2 font-sans text-sm font-medium text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} ({opt.hint})
                  </option>
                ))}
              </select>
            </label>

            <div className="block space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  2단계 모델 (데이터 가공)
                </span>
                <button
                  type="button"
                  onClick={() => setIsStage2PromptModalOpen(true)}
                  title={stage2CustomPrompt ? '2단계 프롬프트 확인/수정 (커스텀 적용 중)' : '2단계 프롬프트 확인/수정'}
                  aria-label="2단계 프롬프트 확인/수정"
                  className="relative inline-flex h-6 w-6 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                >
                  <FileText className="h-3 w-3" />
                  {stage2CustomPrompt && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-editorial-primary ring-2 ring-editorial-surfaceLow dark:bg-editorial-darkPrimary dark:ring-editorial-darkSurfaceLow"
                    />
                  )}
                </button>
              </div>
              <select
                value={stage2Provider}
                onChange={(e) => setStage2Provider(e.target.value as ModelProvider)}
                disabled={isBusy}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2 font-sans text-sm font-medium text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} ({opt.hint})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_140px]">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  1단계 프롬프트 선택
                </span>
                <button
                  type="button"
                  onClick={() => setIsStage1PromptModalOpen(true)}
                  disabled={isBusy || !categoryId}
                  className="inline-flex items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-2.5 py-0.5 font-sans text-[11px] font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                >
                  <FileText className="h-3 w-3" />
                  프롬프트 관리 ({stage1Presets.length})
                </button>
              </div>
              <select
                value={selectedPresetId}
                onChange={(e) => setSelectedPresetId(e.target.value)}
                disabled={isBusy || isLoadingPresets}
                aria-label="1단계 프롬프트 선택"
                className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2 font-sans text-sm font-medium text-editorial-ink outline-none focus:border-editorial-primary disabled:opacity-60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              >
                <option value="">기본 1단계 프롬프트 (내장)</option>
                {stage1Presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name}
                  </option>
                ))}
              </select>
              {selectedPreset?.description && (
                <p className="font-sans text-[11px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  {selectedPreset.description}
                </p>
              )}
            </div>

            <label className="block space-y-1.5">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                문장 수
              </span>
              <input
                type="number"
                min={5}
                max={30}
                value={sentenceCount}
                onChange={(e) => setSentenceCount(Math.max(5, Math.min(30, Number(e.target.value) || 20)))}
                disabled={isBusy}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2 font-mono text-sm font-semibold tabular-nums text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-editorial-border/70 pt-4 dark:border-editorial-darkBorder">
            <button
              type="button"
              onClick={() => void handleRunOneClickPipeline()}
              disabled={isBusy || !categoryId}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Wand2 className="h-4 w-4" />
              )}
              자동 생성
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/60 px-4 py-2.5 text-xs dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
          <div className="flex flex-wrap items-center gap-2 font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            <span className="font-semibold text-editorial-ink dark:text-editorial-darkInk">생성 설정</span>
            <span>· 프롬프트: {selectedPreset ? selectedPreset.name : '기본값'}</span>
            <span>· 1단계 {MODEL_OPTIONS.find((m) => m.id === stage1Provider)?.label}</span>
            <span>· 2단계 {MODEL_OPTIONS.find((m) => m.id === stage2Provider)?.label}</span>
            {stage1Data && (
              <span className="rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                {getBundleLevelDisplay(stage1Data.level, 'ko').label} · {stage1Data.type === 'conversation' ? '대화형' : '일반형'}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setActivePhase('setup')}
            className="font-sans text-xs font-semibold text-editorial-primary hover:underline disabled:opacity-50 dark:text-editorial-darkPrimary"
          >
            설정 변경
          </button>
        </div>
      )}

      {/* Stage 1 Review & Edit Workspace */}
      {activePhase === 'stage1' && stage1Data && (
        <div className="space-y-5 rounded-lg border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-editorial-border pb-3 dark:border-editorial-darkBorder">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                1단계 결과 검토 · 수정
              </h3>
              <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                주제·어휘·문장·번역을 다듬은 뒤 2단계 학습 데이터 가공을 실행하세요.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRunStage1Only()}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3.5 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted"
              >
                <RotateCw className="h-3.5 w-3.5" />
                1단계 다시 생성
              </button>
              <button
                type="button"
                onClick={() => void handleRunStage2Only()}
                disabled={isBusy || stage1IncompleteCount > 0}
                className="inline-flex items-center gap-1.5 rounded-full bg-editorial-primary px-4 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
              >
                {runningStep === 'stage2' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowRight className="h-3.5 w-3.5" />
                )}
                2단계 실행 (학습 데이터 가공)
              </button>
            </div>
          </div>

          {/* Metadata Editors */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="space-y-1">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">한국어 제목</span>
              <input
                type="text"
                value={stage1Data.title}
                onChange={(e) => setStage1Data({ ...stage1Data, title: e.target.value })}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
              />
            </label>
            <label className="space-y-1">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">영어 제목</span>
              <input
                type="text"
                value={stage1Data.title_en}
                onChange={(e) => setStage1Data({ ...stage1Data, title_en: e.target.value })}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
              />
            </label>
            <label className="space-y-1">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">한국어 설명</span>
              <textarea
                rows={2}
                value={stage1Data.description}
                onChange={(e) => setStage1Data({ ...stage1Data, description: e.target.value })}
                className="w-full resize-y rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
              />
            </label>
            <label className="space-y-1">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">영어 설명</span>
              <textarea
                rows={2}
                value={stage1Data.description_en}
                onChange={(e) => setStage1Data({ ...stage1Data, description_en: e.target.value })}
                className="w-full resize-y rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
              />
            </label>
            <label className="space-y-1">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">학습 목표</span>
              <input
                type="text"
                value={stage1Data.learning_goal}
                onChange={(e) => setStage1Data({ ...stage1Data, learning_goal: e.target.value })}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
              />
            </label>
            <label className="space-y-1">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">난이도</span>
              <select
                value={stage1Data.level}
                onChange={(e) => {
                  const nextLevel = Number(e.target.value);
                  setStage1Data({
                    ...stage1Data,
                    level: nextLevel,
                    jlpt_level: getBundleLevelDisplay(nextLevel, 'en').code,
                  });
                }}
                className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 py-2 font-sans text-sm font-medium text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
              >
                {bundleLevelOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Conversation Speakers (TTS gender reference) */}
          {stage1Data.type === 'conversation' && stage1Data.speakers && stage1Data.speakers.length > 0 && (
            <div className="space-y-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/60 p-3.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-sans text-xs font-semibold text-editorial-inkMuted">
                  대화 화자 설정 (TTS 성별 자동 매칭 참고)
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {stage1Data.speakers.map((speaker, spIdx) => (
                  <div
                    key={speaker.key}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-editorial-border bg-editorial-surface p-2.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                  >
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-editorial-secondaryBg font-mono text-[11px] font-bold uppercase text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                      {speaker.key}
                    </span>
                    <input
                      type="text"
                      value={speaker.name}
                      onChange={(e) => {
                        const nextSpeakers = [...(stage1Data.speakers || [])];
                        nextSpeakers[spIdx] = { ...speaker, name: e.target.value };
                        setStage1Data({ ...stage1Data, speakers: nextSpeakers });
                      }}
                      placeholder="화자 이름"
                      className="min-w-0 flex-1 rounded border border-editorial-border bg-editorial-surfaceLow px-2 py-1 font-jp text-xs font-semibold text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
                    />
                    <input
                      type="text"
                      value={speaker.role || ''}
                      onChange={(e) => {
                        const nextSpeakers = [...(stage1Data.speakers || [])];
                        nextSpeakers[spIdx] = { ...speaker, role: e.target.value };
                        setStage1Data({ ...stage1Data, speakers: nextSpeakers });
                      }}
                      placeholder="역할"
                      className="w-24 rounded border border-editorial-border bg-editorial-surfaceLow px-2 py-1 font-sans text-xs text-editorial-inkMuted outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted"
                    />
                    <select
                      value={speaker.gender || (spIdx % 2 === 0 ? 'female' : 'male')}
                      onChange={(e) => {
                        const nextSpeakers = [...(stage1Data.speakers || [])];
                        nextSpeakers[spIdx] = { ...speaker, gender: e.target.value as SpeakerGender };
                        setStage1Data({ ...stage1Data, speakers: nextSpeakers });
                      }}
                      aria-label={`${speaker.name || speaker.key} 성별`}
                      className="rounded border border-editorial-border bg-editorial-surfaceLow px-2 py-1 font-sans text-xs font-semibold text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk"
                    >
                      <option value="female">여성</option>
                      <option value="male">남성</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Core Vocabulary */}
          <div className="space-y-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/60 p-3.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans text-xs font-semibold text-editorial-inkMuted">
                핵심 어휘 (<span className="font-mono tabular-nums">{stage1Data.target_vocabulary.length}</span>개)
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newVocabInput}
                  onChange={(e) => setNewVocabInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addVocabChip();
                    }
                  }}
                  placeholder="어휘 추가"
                  className="w-32 rounded-md border border-editorial-border bg-editorial-surface px-2.5 py-1 font-jp text-xs outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                />
                <button
                  type="button"
                  onClick={addVocabChip}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-editorial-border bg-editorial-surface text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stage1Data.target_vocabulary.map((word) => (
                <span
                  key={word}
                  className="inline-flex items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-2.5 py-0.5 font-jp text-xs font-medium text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                >
                  {word}
                  <button
                    type="button"
                    onClick={() => removeVocabChip(word)}
                    className="text-editorial-inkMuted hover:text-red-600"
                    aria-label={`${word} 삭제`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Review Summary */}
          <div className="rounded-lg border border-editorial-border bg-editorial-tertiaryBg/45 p-3.5 text-xs dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/25">
            <p className="font-sans font-bold text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
              1단계 자체 검토 요약 (자연스러움 · 학습 흐름)
            </p>
            <p className="mt-1 font-sans text-editorial-ink dark:text-editorial-darkInk">
              {stage1Data.review_summary.naturalness_check}
            </p>
            {stage1Data.review_summary.flow_notes && (
              <p className="mt-1 font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                흐름: {stage1Data.review_summary.flow_notes}
              </p>
            )}
            {stage1Data.review_summary.adjustments.length > 0 && (
              <ul className="mt-1.5 list-disc space-y-0.5 pl-4 font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {stage1Data.review_summary.adjustments.map((adj, idx) => (
                  <li key={idx}>{adj}</li>
                ))}
              </ul>
            )}
          </div>

          {/* Editable Sentences */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex flex-wrap items-center gap-2 font-sans text-xs font-semibold text-editorial-inkMuted">
                <span>
                  문장 목록 (<span className="font-mono tabular-nums">{stage1Data.items.length}</span>개)
                </span>
                {stage1DuplicateIndexes.size > 0 && (
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:bg-red-950/40 dark:text-red-300">
                    기존 문장 중복 {stage1DuplicateIndexes.size}건
                  </span>
                )}
                {stage1InternalDuplicateIndexes.size > 0 && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    번들 내 중복 {stage1InternalDuplicateIndexes.size}건
                  </span>
                )}
                {stage1IncompleteCount > 0 && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    빈 항목 {stage1IncompleteCount}건 (문장·번역 필수)
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={addStage1Item}
                className="inline-flex items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
              >
                <Plus className="h-3.5 w-3.5" />
                문장 추가
              </button>
            </div>

            <div className="space-y-2">
              {stage1Data.items.map((item, idx) => {
                const isDup = stage1DuplicateIndexes.has(idx);
                const isInternalDup = stage1InternalDuplicateIndexes.has(idx);
                const missingSentence = !item.sentence.trim();
                const missingKo = !item.translation.trim();
                const missingEn = !item.translation_en.trim();
                const hasRowWarning = isInternalDup || missingSentence || missingKo || missingEn;
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border p-3 ${
                      isDup
                        ? 'border-red-200 bg-red-50/40 dark:border-red-900/50 dark:bg-red-950/20'
                        : hasRowWarning
                          ? 'border-amber-200 bg-amber-50/35 dark:border-amber-900/50 dark:bg-amber-950/15'
                          : 'border-editorial-border/80 bg-editorial-surfaceLow/50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-2 w-6 shrink-0 font-mono text-xs font-bold tabular-nums text-editorial-primary dark:text-editorial-darkPrimary">
                        {idx + 1}.
                      </span>
                      <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-3">
                        <div className="flex flex-wrap items-center gap-1.5 lg:col-span-3">
                          {stage1Data.type === 'conversation' && stage1Data.speakers && (
                            <select
                              value={item.speaker || stage1Data.speakers[0]?.key || ''}
                              onChange={(e) => updateStage1Item(idx, { speaker: e.target.value })}
                              className="shrink-0 rounded-md border border-editorial-border bg-editorial-surface px-2 py-1.5 font-sans text-xs font-semibold text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
                            >
                              {stage1Data.speakers.map((sp) => (
                                <option key={sp.key} value={sp.key}>
                                  {sp.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            value={item.sentence}
                            onChange={(e) => updateStage1Item(idx, { sentence: e.target.value })}
                            placeholder="일본어 문장 (필수)"
                            className={`min-w-0 flex-1 basis-48 rounded-md border bg-editorial-surface px-3 py-1.5 font-jp text-sm font-semibold text-editorial-ink outline-none focus:border-editorial-primary dark:bg-editorial-darkSurface dark:text-editorial-darkInk ${
                              missingSentence
                                ? 'border-amber-400 dark:border-amber-700'
                                : 'border-editorial-border dark:border-editorial-darkBorder'
                            }`}
                          />
                          {isDup && (
                            <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 font-sans text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                              기존 중복
                            </span>
                          )}
                          {isInternalDup && (
                            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 font-sans text-[10px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              내부 중복
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={item.translation}
                          onChange={(e) => updateStage1Item(idx, { translation: e.target.value })}
                          placeholder="한국어 번역 (필수)"
                          className={`w-full rounded-md border bg-editorial-surface px-3 py-1.5 font-sans text-xs text-editorial-ink outline-none focus:border-editorial-primary dark:bg-editorial-darkSurface dark:text-editorial-darkInk lg:col-span-2 ${
                            missingKo
                              ? 'border-amber-400 dark:border-amber-700'
                              : 'border-editorial-border dark:border-editorial-darkBorder'
                          }`}
                        />
                        <input
                          type="text"
                          value={item.translation_en}
                          onChange={(e) => updateStage1Item(idx, { translation_en: e.target.value })}
                          placeholder="English translation (필수)"
                          className={`w-full rounded-md border bg-editorial-surface px-3 py-1.5 font-sans text-xs text-editorial-inkMuted outline-none focus:border-editorial-primary dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted ${
                            missingEn
                              ? 'border-amber-400 dark:border-amber-700'
                              : 'border-editorial-border dark:border-editorial-darkBorder'
                          }`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeStage1Item(idx)}
                        disabled={stage1Data.items.length <= 1}
                        className="mt-1.5 p-1 text-editorial-inkMuted hover:text-red-600 disabled:opacity-30"
                        title="문장 삭제"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-editorial-border pt-4 dark:border-editorial-darkBorder">
            <button
              type="button"
              onClick={() => void handleRunStage2Only()}
              disabled={isBusy || stage1IncompleteCount > 0}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
            >
              {runningStep === 'stage2' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              2단계 실행 (학습 데이터 가공)
            </button>
          </div>
        </div>
      )}

      {/* Stage 2 Processed Data & Integrity Workspace */}
      {activePhase === 'stage2' && stage2Data && (
        <div className="space-y-5 rounded-lg border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-editorial-border pb-3 dark:border-editorial-darkBorder">
            <div>
              <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                2단계 가공 결과 · 정합성 검토
              </h3>
              <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {stage2Data.title} · {getBundleLevelDisplay(stage2Data.level, 'ko').label} ·{' '}
                {stage2Data.items.length}문장
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActivePhase('stage1')}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3.5 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                1단계 수정
              </button>
              <button
                type="button"
                onClick={() => void handleRunStage2Only()}
                disabled={isBusy}
                className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-3.5 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
              >
                <RotateCw className="h-3.5 w-3.5" />
                2단계 다시 가공
              </button>
            </div>
          </div>

          {/* Integrity Banner */}
          {liveStage2Audit && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm ${
                liveStage2Audit.isValid
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300'
              }`}
            >
              <div className="flex items-center gap-2 font-sans font-semibold">
                {liveStage2Audit.isValid ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
                <span>
                  {liveStage2Audit.isValid
                    ? `정합성 통과 (${liveStage2Audit.checkedCount} / ${liveStage2Audit.checkedCount}문장)`
                    : `정합성 확인 필요 · 오류 ${liveStage2Audit.errorCount}건 / 경고 ${liveStage2Audit.warningCount}건`}
                </span>
              </div>
              {repairedCount > 0 && (
                <span className="rounded-full border border-emerald-300 bg-editorial-surface px-2.5 py-0.5 font-sans text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-editorial-darkSurface dark:text-emerald-300">
                  자동 복구 {repairedCount}문장
                </span>
              )}
            </div>
          )}

          {/* Processed Sentence Cards */}
          <div className="space-y-3">
            {stage2Data.items.map((item, idx) => {
              const rowIssues = issuesByIndex.get(idx) || [];
              const hasError = rowIssues.some((issue) => issue.severity === 'error');
              const isEditingChunks = editingChunkIndex === idx;

              return (
                <div
                  key={idx}
                  className={`space-y-2.5 rounded-lg border p-3.5 sm:p-4 ${
                    hasError
                      ? 'border-red-200 bg-red-50/35 dark:border-red-900/50 dark:bg-red-950/20'
                      : 'border-editorial-border bg-editorial-surfaceLow/50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold tabular-nums text-editorial-primary dark:text-editorial-darkPrimary">
                          #{idx + 1}
                        </span>
                        {item.speaker && (() => {
                          const sp = stage2Data.speakers?.find((s) => s.key === item.speaker);
                          return (
                            <span className="inline-flex items-center gap-1 rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-sans text-[10px] font-bold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                              <span>{sp?.name || item.speaker}</span>
                              {sp?.gender && (
                                <span className="opacity-75">
                                  ({sp.gender === 'female' ? '여' : '남'})
                                </span>
                              )}
                            </span>
                          );
                        })()}
                        <JapaneseText
                          text={item.sentence}
                          reading={item.reading}
                          rubyTokens={item.ruby_tokens}
                          showFuriganaOverride={true}
                          showRomajiOverride={false}
                          className="break-words text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk"
                        />
                      </div>
                      <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                        {item.translation} · <span className="italic">{item.translation_en}</span>
                      </p>
                    </div>

                    {rowIssues.length === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                        <Check className="h-3 w-3" /> 정상
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-sans text-[11px] font-semibold text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3" /> 이슈 {rowIssues.length}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                    <label className="space-y-1">
                      <span className="font-sans text-[11px] font-semibold text-editorial-inkMuted">히라가나 읽기 (reading)</span>
                      <input
                        type="text"
                        value={item.reading}
                        onChange={(e) => updateStage2Item(idx, { reading: e.target.value })}
                        className="w-full rounded-md border border-editorial-border bg-editorial-surface px-2.5 py-1.5 font-jp text-xs text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-sans text-[11px] font-semibold text-editorial-inkMuted">수정 헵번식 로마자 (romaji)</span>
                      <input
                        type="text"
                        value={item.romaji}
                        onChange={(e) => updateStage2Item(idx, { romaji: e.target.value })}
                        className="w-full rounded-md border border-editorial-border bg-editorial-surface px-2.5 py-1.5 font-mono text-xs text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
                      />
                    </label>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-sans text-[11px] font-semibold text-editorial-inkMuted">
                        어순 배열 청크 ({item.scramble_chunks.length}개)
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingChunkIndex(isEditingChunks ? null : idx)}
                        className="font-sans text-[11px] font-semibold text-editorial-primary hover:underline dark:text-editorial-darkPrimary"
                      >
                        {isEditingChunks ? '칩으로 보기' : '청크 편집 (| 구분)'}
                      </button>
                    </div>
                    {isEditingChunks ? (
                      <input
                        type="text"
                        value={item.scramble_chunks.join(' | ')}
                        onChange={(e) =>
                          updateStage2Item(idx, {
                            scramble_chunks: e.target.value
                              .split('|')
                              .map((part) => part.trim())
                              .filter(Boolean),
                          })
                        }
                        className="w-full rounded-md border border-editorial-border bg-editorial-surface px-2.5 py-1.5 font-jp text-xs text-editorial-ink outline-none focus:border-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
                      />
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {item.scramble_chunks.map((chunk, chunkIdx) => (
                          <span
                            key={chunkIdx}
                            className="rounded-md border border-editorial-border bg-editorial-surface px-2 py-0.5 font-jp text-xs font-medium text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk"
                          >
                            {chunk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {rowIssues.length > 0 && (
                    <ul className="space-y-1 rounded-md border border-red-200/80 bg-red-50/60 px-3 py-2 font-sans text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                      {rowIssues.map((issue, issueIdx) => (
                        <li key={issueIdx}>
                          [{issue.severity === 'error' ? '오류' : '경고'}] {issue.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-end gap-2 border-t border-editorial-border pt-4 dark:border-editorial-darkBorder">
            <button
              type="button"
              onClick={() => void handleSave(false)}
              disabled={isBusy}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-editorial-border bg-editorial-surface px-5 py-2.5 font-sans text-sm font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
            >
              {runningStep === 'saving' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              대기 목록에 저장
            </button>
            <button
              type="button"
              onClick={() => void handleSave(true)}
              disabled={isBusy}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-editorial-primary px-5 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
            >
              {runningStep === 'saving' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              저장 후 바로 번들 등록
            </button>
          </div>
        </div>
      )}

      <Stage1PromptManagerModal
        isOpen={isStage1PromptModalOpen}
        onClose={() => setIsStage1PromptModalOpen(false)}
        categoryId={categoryId}
        categoryName={categoryName}
        defaultPrompt={DEFAULT_STAGE1_PROMPT_TEMPLATE}
        presets={stage1Presets}
        selectedPresetId={selectedPresetId}
        onPresetsChange={setStage1Presets}
        onSelectPreset={setSelectedPresetId}
      />

      <Stage2PromptModal
        isOpen={isStage2PromptModalOpen}
        onClose={() => setIsStage2PromptModalOpen(false)}
        defaultPrompt={DEFAULT_STAGE2_PROMPT_TEMPLATE}
        customPrompt={stage2CustomPrompt}
        onSaved={setStage2CustomPrompt}
      />
    </div>
  );
}
