'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  MAX_VERIFY_BATCH_SIZE,
  chunkArray,
  classifyAutoVerifyResult,
  isAutoVerifySafeCategory,
  reconcileSavedSessionResults,
  resolveAutoVerifyRequestCount,
} from '@/lib/words/auto-verify';
import type { AutoVerifyBatchSize } from '@/lib/words/auto-verify';
import type { AutoVerifyResult } from '../AutoVerifyWizard';
import type { Word } from '../words.types';

export type { AutoVerifyBatchSize };
export type WizardAction = 'approve' | 'reapprove' | 'confirm' | 'reject' | 'incomplete' | 'hold';
export type AutoVerifyModelProvider = 'deepseek' | 'chatgpt' | 'gemini';
type SelectedCorrection = AutoVerifyResult['corrected_data'];

export interface SavedAutoVerifySession {
  results: AutoVerifyResult[];
  decisionsByWordId: Record<number, WizardAction>;
  currentIndex: number;
  modelProvider: AutoVerifyModelProvider;
  updatedAt?: string | null;
}

export interface AutoVerifyScanProgress {
  completed: number;
  total: number;
  currentChunk: number;
  totalChunks: number;
}

export interface SavedAutoVerifySessionSummary {
  totalCount: number;
  unresolvedCount: number;
  modelProvider: AutoVerifyModelProvider;
  updatedAt: string | null;
}

interface UseAutoVerificationOptions {
  words: Word[];
  setWords: Dispatch<SetStateAction<Word[]>>;
  targetWords?: Word[];
  sessionScope?: string;
  initialSession?: SavedAutoVerifySession | null;
}

function findNextUnresolvedIndex(
  items: AutoVerifyResult[],
  decisions: Record<number, WizardAction>,
  currentIdx: number
): number {
  for (let i = currentIdx + 1; i < items.length; i += 1) {
    if (!decisions[items[i].id]) {
      return i;
    }
  }
  for (let i = 0; i <= currentIdx && i < items.length; i += 1) {
    if (!decisions[items[i].id]) {
      return i;
    }
  }
  return -1;
}

export function useAutoVerification({
  words,
  setWords,
  targetWords,
  sessionScope = 'words',
  initialSession,
}: UseAutoVerificationOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<AutoVerifyScanProgress | null>(null);
  const [results, setResults] = useState<AutoVerifyResult[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [batchSize, setBatchSize] = useState<AutoVerifyBatchSize>(5);
  const [isSaving, setIsSaving] = useState(false);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [retryingWordId, setRetryingWordId] = useState<number | null>(null);
  const [decisionsByWordId, setDecisionsByWordId] = useState<Record<number, WizardAction>>({});
  const [savedSession, setSavedSession] = useState<SavedAutoVerifySession | null>(
    initialSession ?? null
  );

  const lastScanConfigRef = useRef<{
    modelProvider: AutoVerifyModelProvider;
    customPrompt?: string | null;
  } | null>(null);
  const stopRequestedRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const persistSession = async (nextSession: Omit<SavedAutoVerifySession, 'updatedAt'>) => {
    try {
      const response = await fetch('/api/admin/words/auto-verify/session', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: sessionScope,
          results: nextSession.results,
          decisionsByWordId: nextSession.decisionsByWordId,
          currentIndex: nextSession.currentIndex,
          modelProvider: nextSession.modelProvider,
        }),
      });
      if (!response.ok) return;
      const data = await response.json();
      setSavedSession(data?.session ?? { ...nextSession, updatedAt: new Date().toISOString() });
    } catch (error) {
      console.error('자동 검수 세션 저장 실패:', error);
    }
  };

  const clearPersistedSession = async () => {
    setSavedSession(null);
    try {
      await fetch(
        `/api/admin/words/auto-verify/session?scope=${encodeURIComponent(sessionScope)}`,
        { method: 'DELETE' }
      );
    } catch (error) {
      console.error('자동 검수 세션 삭제 실패:', error);
    }
  };

  useEffect(() => {
    if (initialSession !== undefined) return;
    let cancelled = false;

    const loadSession = async () => {
      try {
        const response = await fetch(
          `/api/admin/words/auto-verify/session?scope=${encodeURIComponent(sessionScope)}`
        );
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && data?.session) {
          setSavedSession(data.session);
        }
      } catch (error) {
        console.error('자동 검수 세션 조회 실패:', error);
      }
    };

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, [initialSession, sessionScope]);

  const savedSessionSummary = useMemo<SavedAutoVerifySessionSummary | null>(() => {
    if (!savedSession || !Array.isArray(savedSession.results) || savedSession.results.length === 0) {
      return null;
    }

    const wordsById = new Map(words.map((word) => [word.id, word]));
    const reconciled = reconcileSavedSessionResults(savedSession, wordsById);
    if (reconciled.unresolvedCount === 0) {
      return null;
    }

    return {
      totalCount: reconciled.totalCount,
      unresolvedCount: reconciled.unresolvedCount,
      modelProvider: savedSession.modelProvider,
      updatedAt: savedSession.updatedAt ?? null,
    };
  }, [savedSession, words]);

  const stopScanning = () => {
    stopRequestedRef.current = true;
    abortControllerRef.current?.abort();
  };

  const start = async (modelProvider: AutoVerifyModelProvider, customPrompt?: string | null) => {
    const sourceWords = targetWords ?? words;
    const wordsToVerify = sourceWords.filter((word) => !word.is_verified);
    if (wordsToVerify.length === 0) {
      alert('검수 대기 상태(is_verified가 false)인 단어가 없습니다.');
      return;
    }

    const requestSize = resolveAutoVerifyRequestCount(batchSize, wordsToVerify.length);
    const wordIds = wordsToVerify.slice(0, requestSize).map((word) => word.id);
    const chunks = chunkArray(wordIds, MAX_VERIFY_BATCH_SIZE);

    lastScanConfigRef.current = { modelProvider, customPrompt };
    stopRequestedRef.current = false;

    setIsOpen(true);
    setIsScanning(true);
    setScanProgress({
      completed: 0,
      total: requestSize,
      currentChunk: 1,
      totalChunks: chunks.length,
    });
    setCurrentIndex(0);
    setResults([]);
    setDecisionsByWordId({});

    const accumulated: AutoVerifyResult[] = [];
    let scanError: string | null = null;

    try {
      for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
        if (stopRequestedRef.current) {
          break;
        }

        setScanProgress({
          completed: accumulated.length,
          total: requestSize,
          currentChunk: chunkIndex + 1,
          totalChunks: chunks.length,
        });

        const controller = new AbortController();
        abortControllerRef.current = controller;

        try {
          const response = await fetch('/api/admin/words/auto-verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              wordIds: chunks[chunkIndex],
              modelProvider,
              ...(customPrompt !== undefined ? { customPrompt } : {}),
            }),
          });
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.error || 'AI 검수 스캔에 실패했습니다.');
          }

          const chunkResults: AutoVerifyResult[] = Array.isArray(data.results) ? data.results : [];
          accumulated.push(...chunkResults);
          setResults([...accumulated]);
          setScanProgress({
            completed: accumulated.length,
            total: requestSize,
            currentChunk: chunkIndex + 1,
            totalChunks: chunks.length,
          });

          if (accumulated.length > 0) {
            await persistSession({
              results: accumulated,
              decisionsByWordId: {},
              currentIndex: 0,
              modelProvider,
            });
          }
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            break;
          }
          scanError = error instanceof Error ? error.message : '스캔 중 오류가 발생했습니다.';
          break;
        } finally {
          abortControllerRef.current = null;
        }
      }

      if (scanError) {
        if (accumulated.length > 0) {
          alert(`${scanError}\n이미 스캔된 ${accumulated.length}건은 자동 저장되어 바로 검수할 수 있습니다.`);
        } else {
          alert(scanError);
        }
      }
    } finally {
      abortControllerRef.current = null;
      setIsScanning(false);
      setScanProgress(null);
      if (accumulated.length === 0) {
        setIsOpen(false);
      }
    }
  };

  const applyAction = async (action: WizardAction, selectedCorrection?: SelectedCorrection) => {
    const currentItem = results[currentIndex];
    if (!currentItem) return;

    setIsSaving(true);
    try {
      const corrected = selectedCorrection || currentItem.corrected_data;
      const shouldApplyCorrection = (action === 'approve' || action === 'reapprove') && corrected;
      const payload: Record<string, unknown> = {
        wordId: currentItem.id,
        action,
      };

      if (shouldApplyCorrection) {
        payload.wordData = {
          word: corrected.word,
          reading: corrected.reading ?? null,
          romaji: corrected.romaji ?? null,
          jlpt_level: corrected.jlpt_level ?? null,
          kanji_info: corrected.kanji_info || {},
          pos: corrected.pos,
          meaning_ko: corrected.meaning_ko,
          meaning_en: corrected.meaning_en,
          gender: corrected.gender,
          declensions: corrected.declensions || {},
          conjugations: corrected.conjugations || {},
          difficulty: corrected.difficulty,
        };
        payload.distractors = corrected.distractors.map((distractor) => ({
          id: distractor.id,
          word: distractor.word,
          meaning_ko: distractor.meaning_ko,
          meaning_en: distractor.meaning_en,
        }));
      }

      const response = await fetch('/api/admin/words/auto-verify', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || '검수 상태 업데이트에 실패했습니다.');
      }

      if (result.word) {
        setWords((current) => current.map((word) => (
          word.id === currentItem.id
            ? { ...result.word, languages: word.languages }
            : word
        )));
      }

      const nextDecisions: Record<number, WizardAction> = {
        ...decisionsByWordId,
        [currentItem.id]: action,
      };
      setDecisionsByWordId(nextDecisions);

      const nextIndex = findNextUnresolvedIndex(results, nextDecisions, currentIndex);
      if (nextIndex === -1) {
        await clearPersistedSession();
        alert('모든 단어 카드의 검수가 완료되었습니다.');
        setIsOpen(false);
        setResults([]);
        setDecisionsByWordId({});
      } else {
        setCurrentIndex(nextIndex);
        await persistSession({
          results,
          decisionsByWordId: nextDecisions,
          currentIndex: nextIndex,
          modelProvider: lastScanConfigRef.current?.modelProvider ?? savedSession?.modelProvider ?? 'chatgpt',
        });
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : '업데이트 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const bulkApproveSafe = async () => {
    const safeTargets = results
      .map((item) => ({
        item,
        category: item.review_category ?? classifyAutoVerifyResult(item),
      }))
      .filter(
        ({ item, category }) => !decisionsByWordId[item.id] && isAutoVerifySafeCategory(category)
      );

    if (safeTargets.length === 0) return;

    setIsBulkSaving(true);
    try {
      const actionByWordId = new Map<number, WizardAction>();
      const allItems = safeTargets.map(({ item, category }) => {
        if (category === 'distractors_only' && item.corrected_data) {
          actionByWordId.set(item.id, 'approve');
          return {
            wordId: item.id,
            action: 'approve' as const,
            wordData: {
              word: item.original_data.word,
              reading: item.original_data.reading ?? null,
              romaji: item.original_data.romaji ?? null,
              jlpt_level: item.original_data.jlpt_level ?? null,
              kanji_info: item.original_data.kanji_info || {},
              pos: item.original_data.pos,
              meaning_ko: item.original_data.meaning_ko,
              meaning_en: item.original_data.meaning_en,
              gender: item.original_data.gender,
              declensions: item.original_data.declensions || {},
              conjugations: item.original_data.conjugations || {},
              difficulty: item.original_data.difficulty,
            },
            distractors: item.corrected_data.distractors.map((distractor) => ({
              id: distractor.id,
              word: distractor.word,
              meaning_ko: distractor.meaning_ko,
              meaning_en: distractor.meaning_en,
            })),
          };
        }

        actionByWordId.set(item.id, 'confirm');
        return {
          wordId: item.id,
          action: 'confirm' as const,
        };
      });

      const chunks = chunkArray(allItems, MAX_VERIFY_BATCH_SIZE);
      const updatedMap = new Map<number, Word>();
      const nextDecisions: Record<number, WizardAction> = { ...decisionsByWordId };
      const failedErrors: string[] = [];

      for (const chunk of chunks) {
        const response = await fetch('/api/admin/words/auto-verify', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: chunk }),
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || '안전 항목 일괄 승인에 실패했습니다.');
        }

        const updatedWordsList: Word[] = Array.isArray(data.updatedWords) ? data.updatedWords : [];
        updatedWordsList.forEach((w) => updatedMap.set(w.id, w));

        const batchResults: Array<{ wordId: number; success: boolean; error?: string }> =
          Array.isArray(data.results) ? data.results : [];
        batchResults.forEach((entry) => {
          if (entry.success) {
            const appliedAction = actionByWordId.get(entry.wordId) ?? 'confirm';
            nextDecisions[entry.wordId] = appliedAction;
          } else {
            failedErrors.push(`#${entry.wordId}: ${entry.error || '저장 실패'}`);
          }
        });
      }

      if (updatedMap.size > 0) {
        setWords((current) =>
          current.map((word) => {
            const updated = updatedMap.get(word.id);
            return updated ? { ...updated, languages: word.languages } : word;
          })
        );
      }

      setDecisionsByWordId(nextDecisions);

      if (failedErrors.length > 0) {
        alert(`일부 항목(${failedErrors.length}건) 일괄 승인에 실패했습니다.\n${failedErrors.join('\n')}`);
      }

      const nextIndex = findNextUnresolvedIndex(results, nextDecisions, -1);
      if (nextIndex === -1) {
        await clearPersistedSession();
        alert('모든 단어 카드의 검수가 완료되었습니다.');
        setIsOpen(false);
        setResults([]);
        setDecisionsByWordId({});
      } else {
        setCurrentIndex(nextIndex);
        await persistSession({
          results,
          decisionsByWordId: nextDecisions,
          currentIndex: nextIndex,
          modelProvider: lastScanConfigRef.current?.modelProvider ?? savedSession?.modelProvider ?? 'chatgpt',
        });
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : '일괄 승인 중 오류가 발생했습니다.');
    } finally {
      setIsBulkSaving(false);
    }
  };

  const retryItem = async (wordId: number) => {
    const modelProvider =
      lastScanConfigRef.current?.modelProvider ?? savedSession?.modelProvider ?? 'chatgpt';
    const customPrompt = lastScanConfigRef.current?.customPrompt;

    setRetryingWordId(wordId);
    try {
      const response = await fetch('/api/admin/words/auto-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordIds: [wordId],
          modelProvider,
          ...(customPrompt !== undefined ? { customPrompt } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || '단일 카드 재스캔에 실패했습니다.');
      }

      const retriedItem: AutoVerifyResult | undefined = data.results?.[0];
      if (!retriedItem) {
        throw new Error('재스캔 결과를 받지 못했습니다.');
      }

      const nextResults = results.map((item) => (item.id === wordId ? retriedItem : item));
      const nextDecisions = { ...decisionsByWordId };
      delete nextDecisions[wordId];

      setResults(nextResults);
      setDecisionsByWordId(nextDecisions);

      await persistSession({
        results: nextResults,
        decisionsByWordId: nextDecisions,
        currentIndex,
        modelProvider,
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : '재스캔 중 오류가 발생했습니다.');
    } finally {
      setRetryingWordId(null);
    }
  };

  const resumeSavedSession = async () => {
    if (!savedSession) return;

    const wordsById = new Map(words.map((word) => [word.id, word]));
    const reconciled = reconcileSavedSessionResults(savedSession, wordsById);

    if (reconciled.results.length === 0 || reconciled.unresolvedCount === 0) {
      await clearPersistedSession();
      alert('저장된 검수 세션의 모든 단어가 이미 처리되었습니다.');
      return;
    }

    lastScanConfigRef.current = { modelProvider: savedSession.modelProvider };
    setResults(reconciled.results);
    setDecisionsByWordId(reconciled.decisionsByWordId);
    setCurrentIndex(reconciled.currentIndex);
    setIsOpen(true);

    const changed =
      reconciled.results.length !== savedSession.results.length ||
      Object.keys(reconciled.decisionsByWordId).length !== Object.keys(savedSession.decisionsByWordId).length ||
      reconciled.currentIndex !== savedSession.currentIndex;

    if (changed) {
      await persistSession({
        results: reconciled.results,
        decisionsByWordId: reconciled.decisionsByWordId,
        currentIndex: reconciled.currentIndex,
        modelProvider: savedSession.modelProvider,
      });
    }
  };

  const discardSavedSession = async () => {
    await clearPersistedSession();
  };

  return {
    isOpen,
    setIsOpen,
    isScanning,
    scanProgress,
    stopScanning,
    results,
    currentIndex,
    setCurrentIndex,
    batchSize,
    setBatchSize,
    isSaving,
    isBulkSaving,
    retryingWordId,
    decisionsByWordId,
    savedSessionSummary,
    hasPersistedSession: Boolean(savedSession),
    start,
    applyAction,
    bulkApproveSafe,
    retryItem,
    resumeSavedSession,
    discardSavedSession,
  };
}
