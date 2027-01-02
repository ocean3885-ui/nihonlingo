import { FileText, History, RotateCcw, Search, SlidersHorizontal, Sparkles, Trash2 } from 'lucide-react';
import type { AutoVerifyBatchSize, SavedAutoVerifySessionSummary } from './hooks/useAutoVerification';
import type { Language, SentenceSortOrder, VerificationFilter, Word } from './words.types';
import { DIFFICULTY_OPTIONS, POS_OPTIONS, TARGET_DISTRACTOR_COUNT } from './words.constants';

interface WordsFiltersProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  languages: Language[];
  filterLanguage: string;
  onLanguageChange: (value: string) => void;
  filterLowDistractors: boolean;
  onLowDistractorsChange: (value: boolean) => void;
  filterMissingAudio: boolean;
  onMissingAudioChange: (value: boolean) => void;
  filterPOS: string;
  onPOSChange: (value: string) => void;
  filterVerification: VerificationFilter;
  onVerificationChange: (value: VerificationFilter) => void;
  filterDifficulty: string;
  onDifficultyChange: (value: string) => void;
  sortOrder: SentenceSortOrder;
  onSortOrderChange: (value: SentenceSortOrder) => void;
  filteredWords: Word[];
  pendingAutoVerifyCount: number;
  autoVerifyBatchSize: AutoVerifyBatchSize;
  onAutoVerifyBatchSizeChange: (value: AutoVerifyBatchSize) => void;
  onStartAutoVerify: () => void;
  onOpenPromptEditor?: () => void;
  hasCustomPrompt?: boolean;
  savedSessionSummary?: SavedAutoVerifySessionSummary | null;
  onResumeSavedSession?: () => void;
  onDiscardSavedSession?: () => void;
  autoVerifyDisabled: boolean;
  totalWordCount: number;
  onResetFilters: () => void;
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow px-3 py-2 transition-colors hover:border-editorial-primary/50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:hover:border-editorial-darkPrimary/50">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <div className="peer relative h-6 w-11 rounded-full bg-editorial-surfaceHigh after:absolute after:start-[2px] after:top-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-editorial-border after:bg-editorial-surface after:transition-all after:content-[''] peer-checked:bg-editorial-primary peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-editorial-secondaryBg/70 dark:bg-editorial-darkSurfaceHigh dark:after:border-editorial-darkBorder dark:after:bg-editorial-darkSurface dark:peer-checked:bg-editorial-darkPrimary dark:peer-focus:ring-editorial-darkSecondaryBg/50" />
      <span className="ms-3 font-sans text-sm font-medium text-editorial-ink dark:text-editorial-darkInk">{label}</span>
    </label>
  );
}

export default function WordsFilters(props: WordsFiltersProps) {
  const activeFilterCount = [
    props.searchTerm.trim() !== '',
    props.filterLanguage !== 'all',
    props.filterLowDistractors,
    props.filterMissingAudio,
    props.filterPOS !== 'all',
    props.filterVerification !== 'all',
    props.filterDifficulty !== 'all',
    props.sortOrder !== 'none',
  ].filter(Boolean).length;

  return (
    <div className="mb-6 space-y-3">
      <section className="rounded-lg border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-editorial text-sm font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">단어 검색 및 필터</h2>
              <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                전체 <span className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{props.totalWordCount}</span>개 중{' '}
                <span className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{props.filteredWords.length}</span>개 표시
              </p>
            </div>
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={props.onResetFilters}
              className="inline-flex items-center justify-center gap-1.5 self-start rounded-full border border-editorial-border bg-editorial-surface px-3.5 py-2 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary sm:self-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              필터 초기화
              <span className="rounded-full bg-editorial-secondaryBg px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                {activeFilterCount}
              </span>
            </button>
          )}
        </div>

        <div className="relative mt-4">
          <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60" />
          <input
            type="search"
            value={props.searchTerm}
            onChange={(event) => props.onSearchChange(event.target.value)}
            placeholder="단어, 읽기(후리가나), 로마자 또는 한국어·영어 의미 검색"
            aria-label="단어 검색"
            className="w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow py-2.5 pl-10 pr-3 font-sans text-sm text-editorial-ink outline-none transition-colors placeholder:text-editorial-inkMuted/60 focus:border-editorial-primary focus:bg-editorial-surface focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk dark:placeholder:text-editorial-darkInkMuted/60 dark:focus:border-editorial-darkPrimary dark:focus:bg-editorial-darkSurfaceLow dark:focus:ring-editorial-darkSecondaryBg/50"
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-3 xl:grid-cols-5">
          <FilterSelect label="언어" value={props.filterLanguage} onChange={props.onLanguageChange}>
            <option value="all">모든 언어</option>
            {props.languages.map((language) => (
              <option key={language.code} value={language.code}>{language.name_ko}</option>
            ))}
          </FilterSelect>

          <FilterSelect label="품사" value={props.filterPOS} onChange={props.onPOSChange}>
            <option value="all">모든 품사</option>
            {POS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </FilterSelect>

          <FilterSelect
            label="검수 상태"
            value={props.filterVerification}
            onChange={(value) => props.onVerificationChange(value as VerificationFilter)}
          >
            <option value="all">전체 상태</option>
            <option value="verified">검수 완료</option>
            <option value="pending">검수 대기</option>
          </FilterSelect>

          <FilterSelect label="난이도 (JLPT)" value={props.filterDifficulty} onChange={props.onDifficultyChange}>
            <option value="all">모든 난이도</option>
            {DIFFICULTY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.value}단계 ({option.label})</option>
            ))}
          </FilterSelect>

          <FilterSelect
            label="정렬"
            value={props.sortOrder}
            onChange={(value) => props.onSortOrderChange(value as SentenceSortOrder)}
            className="col-span-2 sm:col-span-1"
          >
            <option value="none">기본 단어순</option>
            <option value="asc">문장 적은 순</option>
            <option value="desc">문장 많은 순</option>
          </FilterSelect>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-editorial-border/70 pt-4 dark:border-editorial-darkBorder sm:flex-row sm:flex-wrap">
          <Toggle
            checked={props.filterLowDistractors}
            onChange={props.onLowDistractorsChange}
            label={`오답 부족 (${TARGET_DISTRACTOR_COUNT}개 미만)`}
          />
          <Toggle
            checked={props.filterMissingAudio}
            onChange={props.onMissingAudioChange}
            label="음성 데이터 없음"
          />
        </div>
      </section>

      <section className="rounded-lg border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-editorial text-sm font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk">관리 작업</h2>
            <p className="mt-0.5 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              생성 및 자동 검수 작업은 단어 데이터를 변경합니다.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center lg:justify-end">
            <div className="flex min-h-10 flex-wrap items-center gap-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow p-1.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label htmlFor="auto-verify-size" className="shrink-0 pl-2 font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  검수 단위
                </label>
                <select
                  id="auto-verify-size"
                  value={String(props.autoVerifyBatchSize)}
                  onChange={(event) => {
                    const val = event.target.value;
                    props.onAutoVerifyBatchSizeChange(
                      val === 'all' ? 'all' : (Number(val) as AutoVerifyBatchSize)
                    );
                  }}
                  className="flex-1 sm:flex-none rounded-md border border-editorial-border bg-editorial-surface px-2 py-1.5 font-mono text-xs font-semibold tabular-nums text-editorial-ink outline-none focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50"
                >
                  <option value="5">5개</option>
                  <option value="10">10개</option>
                  <option value="20">20개</option>
                  <option value="all">전체 ({props.pendingAutoVerifyCount}개)</option>
                </select>
              </div>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={props.onStartAutoVerify}
                  disabled={props.autoVerifyDisabled}
                  className="inline-flex flex-1 sm:flex-none min-h-8 items-center justify-center gap-1.5 rounded-full bg-editorial-primary px-4 py-1.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
                >
                  <Sparkles className="h-4 w-4" />
                  자동 검수
                </button>
                {props.onOpenPromptEditor && (
                  <button
                    type="button"
                    onClick={props.onOpenPromptEditor}
                    title={props.hasCustomPrompt ? '자동 검수 프롬프트 확인/수정 (커스텀 적용 중)' : '자동 검수 프롬프트 확인/수정'}
                    aria-label="자동 검수 프롬프트 확인/수정"
                    className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {props.hasCustomPrompt && (
                      <span
                        aria-hidden="true"
                        className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-editorial-primary ring-2 ring-editorial-surface dark:bg-editorial-darkPrimary dark:ring-editorial-darkSurface"
                      />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {props.savedSessionSummary && props.savedSessionSummary.unresolvedCount > 0 && (
          <div className="mt-3 flex flex-col gap-2.5 rounded-lg border border-editorial-border bg-editorial-tertiaryBg/45 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/25">
            <div className="flex items-center gap-2 text-xs font-sans text-editorial-ink dark:text-editorial-darkInk">
              <History className="h-4 w-4 shrink-0 text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk" />
              <span>
                저장된 자동 검수 세션 · 남은 미처리{' '}
                <span className="font-mono font-semibold tabular-nums text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
                  {props.savedSessionSummary.unresolvedCount} / {props.savedSessionSummary.totalCount}
                </span>
                건
              </span>
            </div>
            <div className="flex items-center gap-2">
              {props.onResumeSavedSession && (
                <button
                  type="button"
                  onClick={props.onResumeSavedSession}
                  disabled={props.autoVerifyDisabled}
                  className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1.5 rounded-full bg-editorial-primary px-3.5 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-editorial-primaryHover disabled:opacity-50 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
                >
                  이어서 검수하기
                </button>
              )}
              {props.onDiscardSavedSession && (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('저장된 검수 세션을 삭제하시겠습니까? 이미 승인/저장한 단어는 유지됩니다.')) {
                      props.onDiscardSavedSession?.();
                    }
                  }}
                  disabled={props.autoVerifyDisabled}
                  className="inline-flex flex-1 sm:flex-none justify-center items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-red-800 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                >
                  <Trash2 className="h-3 w-3" />
                  세션 삭제
                </button>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  className = '',
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${className}`.trim()}>
      <span className="mb-1.5 block font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-3 py-2.5 font-sans text-sm font-medium text-editorial-ink outline-none transition-colors focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInk dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50"
      >
        {children}
      </select>
    </label>
  );
}
