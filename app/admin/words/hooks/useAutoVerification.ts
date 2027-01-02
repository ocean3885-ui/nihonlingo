'use client';

import { useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import {
  classifyAutoVerifyResult,
  isAutoVerifySafeCategory,
} from '@/lib/words/auto-verify';
import type { AutoVerifyResult } from '../AutoVerifyWizard';
import type { Word } from '../words.types';

export type WizardAction = 'approve' | 'reapprove' | 'confirm' | 'reject' | 'incomplete' | 'hold';
export type AutoVerifyModelProvider = 'deepseek' | 'chatgpt' | 'gemini';
type SelectedCorrection = AutoVerifyResult['corrected_data'];

interface UseAutoVerificationOptions {
  words: Word[];
  setWords: Dispatch<SetStateAction<Word[]>>;
  targetWords?: Word[];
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

export function useAutoVerification({ words, setWords, targetWords }: UseAutoVerificationOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [results, setResults] = useState<AutoVerifyResult[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [batchSize, setBatchSize] = useState(5);
  const [isSaving, setIsSaving] = useState(false);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [retryingWordId, setRetryingWordId] = useState<number | null>(null);
  const [decisionsByWordId, setDecisionsByWordId] = useState<Record<number, WizardAction>>({});
  const lastScanConfigRef = useRef<{
    modelProvider: AutoVerifyModelProvider;
    customPrompt?: string | null;
  } | null>(null);

  const start = async (modelProvider: AutoVerifyModelProvider, customPrompt?: string | null) => {
    const sourceWords = targetWords ?? words;
    const wordsToVerify = sourceWords.filter((word) => !word.is_verified);
    if (wordsToVerify.length === 0) {
      alert('검수 대기 상태(is_verified가 false)인 단어가 없습니다.');
      return;
    }

    const requestSize = Math.min(batchSize, wordsToVerify.length);
    lastScanConfigRef.current = { modelProvider, customPrompt };

    setIsOpen(true);
    setIsScanning(true);
    setCurrentIndex(0);
    setResults([]);
    setDecisionsByWordId({});

    try {
      const response = await fetch('/api/admin/words/auto-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordIds: wordsToVerify.slice(0, requestSize).map((word) => word.id),
          modelProvider,
          ...(customPrompt !== undefined ? { customPrompt } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'AI 검수 스캔에 실패했습니다.');
      }
      setResults(data.results || []);
    } catch (error) {
      alert(error instanceof Error ? error.message : '스캔 중 오류가 발생했습니다.');
      setIsOpen(false);
    } finally {
      setIsScanning(false);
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
        alert('모든 단어 카드의 검수가 완료되었습니다.');
        setIsOpen(false);
        setResults([]);
        setDecisionsByWordId({});
      } else {
        setCurrentIndex(nextIndex);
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
      const items = safeTargets.map(({ item, category }) => {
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

      const response = await fetch('/api/admin/words/auto-verify', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || '안전 항목 일괄 승인에 실패했습니다.');
      }

      const updatedWordsList: Word[] = Array.isArray(data.updatedWords) ? data.updatedWords : [];
      if (updatedWordsList.length > 0) {
        const updatedMap = new Map(updatedWordsList.map((w) => [w.id, w]));
        setWords((current) =>
          current.map((word) => {
            const updated = updatedMap.get(word.id);
            return updated ? { ...updated, languages: word.languages } : word;
          })
        );
      }

      const batchResults: Array<{ wordId: number; success: boolean; error?: string }> =
        Array.isArray(data.results) ? data.results : [];
      const nextDecisions: Record<number, WizardAction> = { ...decisionsByWordId };
      const failedErrors: string[] = [];

      batchResults.forEach((entry) => {
        if (entry.success) {
          const appliedAction = actionByWordId.get(entry.wordId) ?? 'confirm';
          nextDecisions[entry.wordId] = appliedAction;
        } else {
          failedErrors.push(`#${entry.wordId}: ${entry.error || '저장 실패'}`);
        }
      });

      setDecisionsByWordId(nextDecisions);

      if (failedErrors.length > 0) {
        alert(`일부 항목(${failedErrors.length}건) 일괄 승인에 실패했습니다.\n${failedErrors.join('\n')}`);
      }

      const nextIndex = findNextUnresolvedIndex(results, nextDecisions, -1);
      if (nextIndex === -1) {
        alert('모든 단어 카드의 검수가 완료되었습니다.');
        setIsOpen(false);
        setResults([]);
        setDecisionsByWordId({});
      } else {
        setCurrentIndex(nextIndex);
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : '일괄 승인 중 오류가 발생했습니다.');
    } finally {
      setIsBulkSaving(false);
    }
  };

  const retryItem = async (wordId: number) => {
    const config = lastScanConfigRef.current;
    if (!config) return;

    setRetryingWordId(wordId);
    try {
      const response = await fetch('/api/admin/words/auto-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wordIds: [wordId],
          modelProvider: config.modelProvider,
          ...(config.customPrompt !== undefined ? { customPrompt: config.customPrompt } : {}),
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

      setResults((current) =>
        current.map((item) => (item.id === wordId ? retriedItem : item))
      );
      setDecisionsByWordId((current) => {
        if (!current[wordId]) return current;
        const next = { ...current };
        delete next[wordId];
        return next;
      });
    } catch (error) {
      alert(error instanceof Error ? error.message : '재스캔 중 오류가 발생했습니다.');
    } finally {
      setRetryingWordId(null);
    }
  };

  return {
    isOpen,
    setIsOpen,
    isScanning,
    results,
    currentIndex,
    setCurrentIndex,
    batchSize,
    setBatchSize,
    isSaving,
    isBulkSaving,
    retryingWordId,
    decisionsByWordId,
    start,
    applyAction,
    bulkApproveSafe,
    retryItem,
  };
}
