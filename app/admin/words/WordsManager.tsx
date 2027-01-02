'use client';

import { useState } from 'react';
import { FileText } from 'lucide-react';
import {
  DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE,
  MAX_VERIFY_BATCH_SIZE,
  resolveAutoVerifyRequestCount,
} from '@/lib/words/auto-verify';
import AutoVerifyPromptModal from './AutoVerifyPromptModal';
import AutoVerifyWizard from './AutoVerifyWizard';
import WordCard from './WordCard';
import WordsFilters from './WordsFilters';
import { useAutoVerification } from './hooks/useAutoVerification';
import type { AutoVerifyModelProvider, SavedAutoVerifySession } from './hooks/useAutoVerification';
import type { Language, SentenceSortOrder, VerificationFilter, Word } from './words.types';
import { TARGET_DISTRACTOR_COUNT, WORDS_PER_PAGE } from './words.constants';
import { getCanonicalPOS, getMeaningDisplay } from './words.utils';

interface WordsManagerProps {
  initialWords: Word[];
  languages: Language[];
  initialCustomPrompt?: string | null;
  initialVerifySession?: SavedAutoVerifySession | null;
}

export default function WordsManager({
  initialWords,
  languages,
  initialCustomPrompt = null,
  initialVerifySession = null,
}: WordsManagerProps) {
  const [words, setWords] = useState<Word[]>(initialWords);
  const [deletingWordId, setDeletingWordId] = useState<number | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLanguage, setFilterLanguage] = useState<string>('all');
  const [filterLowDistractors, setFilterLowDistractors] = useState(false);
  const [filterMissingAudio, setFilterMissingAudio] = useState(false);
  const [filterPOS, setFilterPOS] = useState<string>('all');
  const [filterVerification, setFilterVerification] = useState<VerificationFilter>('all');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<SentenceSortOrder>('none');
  const [currentPage, setCurrentPage] = useState(1);
  const [isAutoVerifyModelModalOpen, setIsAutoVerifyModelModalOpen] = useState(false);
  const [autoVerifyModelProvider, setAutoVerifyModelProvider] = useState<AutoVerifyModelProvider>('chatgpt');
  const [customPrompt, setCustomPrompt] = useState<string | null>(initialCustomPrompt);
  const [isPromptModalOpen, setIsPromptModalOpen] = useState(false);

  const filteredWords = words.filter((word) => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !normalizedSearch ||
      word.word.toLowerCase().includes(normalizedSearch) ||
      (word.reading || '').toLowerCase().includes(normalizedSearch) ||
      (word.romaji || '').toLowerCase().includes(normalizedSearch) ||
      getMeaningDisplay(word.meaning_ko).toLowerCase().includes(normalizedSearch) ||
      getMeaningDisplay(word.meaning_en).toLowerCase().includes(normalizedSearch);
    const matchesLanguage = filterLanguage === 'all' || word.lang_code === filterLanguage;
    const matchesLowDistractors =
      !filterLowDistractors || (word.distractor_count ?? 0) < TARGET_DISTRACTOR_COUNT;
    const matchesMissingAudio = !filterMissingAudio || !word.audio_url?.trim();
    const matchesPOS =
      filterPOS === 'all' ||
      word.pos.some((p) => getCanonicalPOS(p) === filterPOS);
    const matchesVerification =
      filterVerification === 'all' ||
      (filterVerification === 'verified' ? word.is_verified === true : word.is_verified !== true);
    const matchesDifficulty =
      filterDifficulty === 'all' || (word.difficulty ?? 1) === Number(filterDifficulty);
    return matchesSearch &&
      matchesLanguage &&
      matchesLowDistractors &&
      matchesMissingAudio &&
      matchesPOS &&
      matchesVerification &&
      matchesDifficulty;
  });

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    filterLanguage !== 'all' ||
    filterLowDistractors ||
    filterMissingAudio ||
    filterPOS !== 'all' ||
    filterVerification !== 'all' ||
    filterDifficulty !== 'all' ||
    sortOrder !== 'none';

  const autoVerification = useAutoVerification({
    words,
    setWords,
    targetWords: filteredWords,
    sessionScope: 'words',
    initialSession: initialVerifySession,
  });
  const pendingAutoVerifyWords = filteredWords.filter((word) => !word.is_verified);
  const autoVerifyRequestSize = resolveAutoVerifyRequestCount(
    autoVerification.batchSize,
    pendingAutoVerifyWords.length
  );

  const sortedWords = [...filteredWords].sort((a, b) => {
    if (sortOrder === 'none') return 0;
    const countA = a.sentence_count || 0;
    const countB = b.sentence_count || 0;
    return sortOrder === 'asc' ? countA - countB : countB - countA;
  });

  const paginatedWords = sortedWords.slice(
    (currentPage - 1) * WORDS_PER_PAGE,
    currentPage * WORDS_PER_PAGE
  );
  const totalPages = Math.ceil(filteredWords.length / WORDS_PER_PAGE);

  const handleDelete = async (id: number) => {
    if (!confirm('정말 이 단어를 삭제하시겠습니까?')) {
      return;
    }

    setDeletingWordId(id);
    try {
      const res = await fetch(`/api/admin/words?id=${id}`, {
        method: 'DELETE',
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || '단어 삭제 실패');
      }

      setWords((current) => current.filter((word) => word.id !== id));
      alert('단어가 삭제되었습니다.');
    } catch (error) {
      alert(error instanceof Error ? error.message : '단어 삭제 중 오류가 발생했습니다.');
    } finally {
      setDeletingWordId(null);
    }
  };

  return (
    <div className="md:ml-64 p-4 pb-24 md:p-8 md:pb-8 pt-20 md:pt-8 bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk min-h-[calc(100vh-5rem)] transition-colors duration-300">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">단어 관리</h1>
            <p className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-1">학습할 단어를 관리합니다.</p>
          </div>
        </div>

        <WordsFilters
          searchTerm={searchTerm}
          onSearchChange={(value) => {
            setSearchTerm(value);
            setCurrentPage(1);
          }}
          languages={languages}
          filterLanguage={filterLanguage}
          onLanguageChange={(value) => {
            setFilterLanguage(value);
            setCurrentPage(1);
          }}
          filterLowDistractors={filterLowDistractors}
          onLowDistractorsChange={(value) => {
            setFilterLowDistractors(value);
            setCurrentPage(1);
          }}
          filterMissingAudio={filterMissingAudio}
          onMissingAudioChange={(value) => {
            setFilterMissingAudio(value);
            setCurrentPage(1);
          }}
          filterPOS={filterPOS}
          onPOSChange={(value) => {
            setFilterPOS(value);
            setCurrentPage(1);
          }}
          filterVerification={filterVerification}
          onVerificationChange={(value) => {
            setFilterVerification(value);
            setCurrentPage(1);
          }}
          filterDifficulty={filterDifficulty}
          onDifficultyChange={(value) => {
            setFilterDifficulty(value);
            setCurrentPage(1);
          }}
          sortOrder={sortOrder}
          onSortOrderChange={(value) => {
            setSortOrder(value);
            setCurrentPage(1);
          }}
          filteredWords={filteredWords}
          pendingAutoVerifyCount={pendingAutoVerifyWords.length}
          autoVerifyBatchSize={autoVerification.batchSize}
          onAutoVerifyBatchSizeChange={autoVerification.setBatchSize}
          onStartAutoVerify={() => setIsAutoVerifyModelModalOpen(true)}
          onOpenPromptEditor={() => setIsPromptModalOpen(true)}
          hasCustomPrompt={Boolean(customPrompt)}
          savedSessionSummary={autoVerification.savedSessionSummary}
          onResumeSavedSession={() => void autoVerification.resumeSavedSession()}
          onDiscardSavedSession={() => void autoVerification.discardSavedSession()}
          autoVerifyDisabled={autoVerification.isSaving || autoVerification.isScanning || autoVerification.isBulkSaving}
          totalWordCount={words.length}
          onResetFilters={() => {
            setSearchTerm('');
            setFilterLanguage('all');
            setFilterLowDistractors(false);
            setFilterMissingAudio(false);
            setFilterPOS('all');
            setFilterVerification('all');
            setFilterDifficulty('all');
            setSortOrder('none');
            setCurrentPage(1);
          }}
        />

        {filteredWords.length === 0 ? (
          <div className="rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 py-16 text-center font-sans text-sm text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
            {searchTerm || filterLanguage !== 'all' || filterLowDistractors || filterMissingAudio || filterPOS !== 'all' || filterVerification !== 'all' || filterDifficulty !== 'all' ? '검색 결과가 없습니다.' : '등록된 단어가 없습니다.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {paginatedWords.map((word) => (
              <WordCard
                key={word.id}
                word={word}
                deleting={deletingWordId === word.id}
                onDelete={(id) => void handleDelete(id)}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex flex-wrap justify-center items-center gap-1.5 sm:gap-2 mt-8">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-editorial-border bg-editorial-surface font-sans text-xs sm:text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 disabled:cursor-not-allowed dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
            >
              이전
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = currentPage;
                if (currentPage <= 3) pageNum = i + 1;
                else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = currentPage - 2 + i;

                // Ensure pageNum is valid
                if (pageNum < 1 || pageNum > totalPages) return null;

                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center rounded-full font-mono text-xs sm:text-sm font-semibold tabular-nums transition-colors ${currentPage === pageNum
                        ? 'bg-editorial-primary text-white border border-editorial-primary dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:border-editorial-darkPrimary'
                        : 'text-editorial-inkMuted bg-editorial-surface border border-editorial-border hover:border-editorial-primary hover:text-editorial-primary dark:text-editorial-darkInkMuted dark:bg-editorial-darkSurface dark:border-editorial-darkBorder dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary'
                      }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-editorial-border bg-editorial-surface font-sans text-xs sm:text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 disabled:cursor-not-allowed dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
            >
              다음
            </button>
          </div>
        )}

        <div className="mt-4 text-center font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          전체 <span className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{words.length}</span>개 중{' '}
          <span className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{filteredWords.length}</span>개 표시 (
          <span className="font-mono tabular-nums">{filteredWords.length === 0 ? 0 : (currentPage - 1) * WORDS_PER_PAGE + 1}-{Math.min(currentPage * WORDS_PER_PAGE, filteredWords.length)}</span>)
        </div>
      </div>

      {isAutoVerifyModelModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-editorial-ink/50 px-3 sm:px-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg border border-editorial-border bg-editorial-surface p-5 shadow-xl dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="font-editorial text-lg font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">자동 검수 모델 선택</h3>
                <p className="mt-1 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  {hasActiveFilters ? '현재 필터 결과 중 ' : ''}검수 대기 단어{' '}
                  <span className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{autoVerifyRequestSize}</span>개를 선택한 모델로 스캔합니다.
                </p>
                {hasActiveFilters && (
                  <p className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    필터 적용됨 · 미검수 대상 <span className="font-mono tabular-nums">{pendingAutoVerifyWords.length}</span>개 중{' '}
                    {autoVerification.batchSize === 'all' ? '전체' : `최대 ${autoVerification.batchSize}개`}
                  </p>
                )}
                {autoVerifyRequestSize > MAX_VERIFY_BATCH_SIZE && (
                  <p className="mt-1 font-sans text-xs text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
                    {MAX_VERIFY_BATCH_SIZE}개씩 나누어 순차 스캔하며, 청크 완료 시마다 자동 저장됩니다.
                  </p>
                )}
                {autoVerification.savedSessionSummary && (
                  <p className="mt-1.5 font-sans text-xs font-medium text-amber-800 dark:text-amber-300">
                    새 검수를 시작하면 저장된 이전 검수 세션({autoVerification.savedSessionSummary.unresolvedCount}건 미처리)이 교체됩니다.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsPromptModalOpen(true)}
                title={customPrompt ? '자동 검수 프롬프트 확인/수정 (커스텀 적용 중)' : '자동 검수 프롬프트 확인/수정'}
                aria-label="자동 검수 프롬프트 확인/수정"
                className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-editorial-border bg-editorial-surfaceLow text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                <FileText className="h-3.5 w-3.5" />
                {customPrompt && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-editorial-primary ring-2 ring-editorial-surface dark:bg-editorial-darkPrimary dark:ring-editorial-darkSurface"
                  />
                )}
              </button>
            </div>

            <div className="space-y-2">
              {AUTO_VERIFY_MODEL_OPTIONS.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                    autoVerifyModelProvider === option.id
                      ? 'border-editorial-primary bg-editorial-secondaryBg/40 dark:border-editorial-darkPrimary dark:bg-editorial-darkSecondaryBg/35'
                      : 'border-editorial-border bg-editorial-surfaceLow/50 hover:bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:hover:bg-editorial-darkSurfaceHigh'
                  }`}
                >
                  <input
                    type="radio"
                    name="auto-verify-model-provider"
                    value={option.id}
                    checked={autoVerifyModelProvider === option.id}
                    onChange={() => setAutoVerifyModelProvider(option.id)}
                    className="mt-1 h-4 w-4 accent-editorial-primary dark:accent-editorial-darkPrimary"
                  />
                  <span>
                    <span className="block font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">{option.name}</span>
                    <span className="block font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{option.description}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAutoVerifyModelModalOpen(false)}
                disabled={autoVerification.isScanning}
                className="rounded-full border border-editorial-border bg-editorial-surface px-4 py-2 font-sans text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAutoVerifyModelModalOpen(false);
                  void autoVerification.start(autoVerifyModelProvider, customPrompt);
                }}
                disabled={autoVerifyRequestSize === 0 || autoVerification.isScanning}
                className="rounded-full bg-editorial-primary px-5 py-2 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
              >
                검수 시작
              </button>
            </div>
          </div>
        </div>
      )}

      {autoVerification.isOpen && (
        <AutoVerifyWizard
          isOpen={autoVerification.isOpen}
          onClose={() => autoVerification.setIsOpen(false)}
          isScanning={autoVerification.isScanning}
          results={autoVerification.results}
          currentWizardIndex={autoVerification.currentIndex}
          setCurrentWizardIndex={autoVerification.setCurrentIndex}
          handleWizardAction={autoVerification.applyAction}
          loading={autoVerification.isSaving}
          decisionsByWordId={autoVerification.decisionsByWordId}
          onBulkApproveSafe={autoVerification.bulkApproveSafe}
          onRetryItem={autoVerification.retryItem}
          isBulkSaving={autoVerification.isBulkSaving}
          retryingWordId={autoVerification.retryingWordId}
          scanProgress={autoVerification.scanProgress}
          onStopScanning={autoVerification.stopScanning}
          hasPersistedSession={autoVerification.hasPersistedSession}
        />
      )}

      <AutoVerifyPromptModal
        isOpen={isPromptModalOpen}
        onClose={() => setIsPromptModalOpen(false)}
        defaultPrompt={DEFAULT_AUTO_VERIFY_PROMPT_TEMPLATE}
        customPrompt={customPrompt}
        onSaved={(nextCustomPrompt) => setCustomPrompt(nextCustomPrompt)}
      />
    </div>
  );
}

const AUTO_VERIFY_MODEL_OPTIONS: {
  id: AutoVerifyModelProvider;
  name: string;
  description: string;
}[] = [
  { id: 'chatgpt', name: 'ChatGPT', description: 'OpenAI API 모델로 정밀 검수' },
  { id: 'gemini', name: 'Gemini', description: 'Google 모델로 빠른 검수' },
  { id: 'deepseek', name: 'DeepSeek', description: '기본 생성 모델로 검수' },
];
