'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search, Filter, Layers, ExternalLink, Settings2, Sparkles } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import { formatDate } from '@/lib/utils';
import CategoryManagerModal from './CategoryManagerModal';
import BundleTypeManagerModal from './BundleTypeManagerModal';
import { listBundles } from '@/lib/supabase/services/bundles';

export interface Bundle {
  id: string;
  category_id: string | null;
  title: string;
  title_en: string | null;
  description: string | null;
  description_en: string | null;
  level: number;
  thumbnail_url: string | null;
  is_published: boolean;
  access_level?: 'free' | 'premium' | null;
  created_at: string;
  updated_at: string;
  study_words_count?: number;
  bundle_words?: Array<{ count: number }> | null;
  bundle_category?: {
    id: string;
    name: string;
    name_en: string | null;
  } | null;
  bundle_type?: {
    id: string;
    name: string;
    code: string | null;
  } | null;
}

export interface BundleItem {
  id: string;
  bundle_id: string;
  word_id: number | null;
  sentence_id: number | null;
  order_index: number;
  words?: {
    id: number;
    word: string;
    meaning_ko: any;
    lang_code: string;
  } | null;
  sentences?: {
    id: number;
    sentence: string;
    translation: string;
  } | null;
}

export default function BundlesManager({ initialBundles }: { initialBundles: Bundle[] }) {
  const [bundles, setBundles] = useState<Bundle[]>(initialBundles);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [selectedLevel, setSelectedLevel] = useState('all');
  const [selectedPublishStatus, setSelectedPublishStatus] = useState('all');
  const [selectedAccessLevel, setSelectedAccessLevel] = useState('all');
  const [selectedStudyWordsStatus, setSelectedStudyWordsStatus] = useState<'all' | 'unspecified' | 'specified'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);
  const itemsPerPage = 12;

  const refreshBundles = async () => {
    const data = await listBundles();
    setBundles(data as Bundle[]);
    setCurrentPage(1);
  };

  const unspecifiedCount = useMemo(() => {
    return bundles.filter((bundle) => (bundle.study_words_count || 0) === 0).length;
  }, [bundles]);

  const categoryOptions = useMemo(() => {
    const categories = new Map<string, string>();
    bundles.forEach((bundle) => {
      if (!bundle.bundle_category?.id) return;
      categories.set(String(bundle.bundle_category.id), bundle.bundle_category.name);
    });
    return Array.from(categories.entries()).sort((a, b) => a[1].localeCompare(b[1], 'ko'));
  }, [bundles]);

  const typeOptions = useMemo(() => {
    const types = new Map<string, string>();
    bundles.forEach((bundle) => {
      if (!bundle.bundle_type?.id) return;
      types.set(String(bundle.bundle_type.id), bundle.bundle_type.name);
    });
    return Array.from(types.entries()).sort((a, b) => a[1].localeCompare(b[1], 'ko'));
  }, [bundles]);

  const levelOptions = useMemo(() => {
    const levels = Array.from(new Set(bundles.map((bundle) => Number(bundle.level || 1)))).filter(Number.isFinite);
    return levels.sort((a, b) => a - b);
  }, [bundles]);

  const filteredBundles = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return bundles.filter((bundle) => {
      const matchesSearch = !normalizedQuery ||
        bundle.title.toLowerCase().includes(normalizedQuery) ||
        (bundle.title_en || '').toLowerCase().includes(normalizedQuery) ||
        (bundle.description || '').toLowerCase().includes(normalizedQuery) ||
        (bundle.description_en || '').toLowerCase().includes(normalizedQuery);

      const matchesCategory = selectedCategory === 'all' || String(bundle.bundle_category?.id || '') === selectedCategory;
      const matchesType = selectedType === 'all' || String(bundle.bundle_type?.id || '') === selectedType;
      const matchesLevel = selectedLevel === 'all' || String(getBundleLevelDisplay(bundle.level, 'ko').value) === selectedLevel;
      const matchesPublishStatus =
        selectedPublishStatus === 'all' ||
        (selectedPublishStatus === 'published' ? bundle.is_published : !bundle.is_published);
      const matchesAccessLevel =
        selectedAccessLevel === 'all' ||
        (selectedAccessLevel === 'premium' ? bundle.access_level === 'premium' : bundle.access_level !== 'premium');
      const matchesStudyWordsStatus =
        selectedStudyWordsStatus === 'all' ||
        (selectedStudyWordsStatus === 'unspecified'
          ? (bundle.study_words_count || 0) === 0
          : (bundle.study_words_count || 0) > 0);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesType &&
        matchesLevel &&
        matchesPublishStatus &&
        matchesAccessLevel &&
        matchesStudyWordsStatus
      );
    });
  }, [
    bundles,
    searchQuery,
    selectedCategory,
    selectedType,
    selectedLevel,
    selectedPublishStatus,
    selectedAccessLevel,
    selectedStudyWordsStatus,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredBundles.length / itemsPerPage));
  const displayedBundles = useMemo(() => {
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * itemsPerPage;
    return filteredBundles.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredBundles, currentPage, totalPages]);

  const pageNumbers = useMemo(() => getPageNumbers(Math.min(currentPage, totalPages), totalPages), [currentPage, totalPages]);

  const resetToFirstPage = () => setCurrentPage(1);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedType('all');
    setSelectedLevel('all');
    setSelectedPublishStatus('all');
    setSelectedAccessLevel('all');
    setSelectedStudyWordsStatus('all');
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchQuery.trim() ||
    selectedCategory !== 'all' ||
    selectedType !== 'all' ||
    selectedLevel !== 'all' ||
    selectedPublishStatus !== 'all' ||
    selectedAccessLevel !== 'all' ||
    selectedStudyWordsStatus !== 'all';

  return (
    <div className="md:ml-64 p-4 md:p-8 pt-20 md:pt-8 bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk min-h-[calc(100vh-5rem)] transition-colors duration-300">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="font-editorial text-3xl font-semibold text-editorial-ink dark:text-editorial-darkInk tracking-tight">번들 관리</h1>
            <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-1">학습 컨텐츠를 번들 단위로 구성하고 관리합니다.</p>
          </div>
          <div className="flex w-full flex-col gap-2 md:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <button
                onClick={() => setIsCategoryModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-2 text-sm font-semibold text-editorial-inkMuted transition-all hover:border-editorial-primary hover:text-editorial-primary active:scale-95 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                <Settings2 className="h-4 w-4" />
                카테고리
              </button>
              <button
                onClick={() => setIsTypeModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-2 text-sm font-semibold text-editorial-inkMuted transition-all hover:border-editorial-primary hover:text-editorial-primary active:scale-95 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                <Layers className="h-4 w-4" />
                번들 타입
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Link
                href="/admin/bundles/make-items"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-editorial-primary/25 bg-editorial-secondaryBg/75 px-4 py-2.5 text-sm font-semibold text-editorial-secondaryInk transition-all hover:bg-editorial-secondaryBg active:scale-95 dark:border-editorial-darkPrimary/30 dark:bg-editorial-darkSecondaryBg/70 dark:text-editorial-darkSecondaryInk dark:hover:bg-editorial-darkSecondaryBg"
              >
                <Sparkles className="h-4 w-4" />
                문장 초안
              </Link>
              <Link
                href="/admin/bundles/new"
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-editorial-primary px-5 py-2.5 text-sm font-semibold text-white transition-all hover:bg-editorial-primaryHover active:scale-95 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
              >
                <Plus className="h-4 w-4" />
                새 번들
              </Link>
            </div>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-editorial-inkMuted/60 group-focus-within:text-editorial-primary dark:text-editorial-darkInkMuted/60 dark:group-focus-within:text-editorial-darkPrimary transition-colors" />
            <input 
              type="text"
              placeholder="번들 제목 또는 설명으로 검색..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                resetToFirstPage();
              }}
              className="w-full pl-12 pr-4 py-3 bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:focus:ring-editorial-darkSecondaryBg/50 focus:border-editorial-primary dark:focus:border-editorial-darkPrimary outline-none transition-all text-editorial-ink dark:text-editorial-darkInk placeholder:text-editorial-inkMuted/60 dark:placeholder:text-editorial-darkInkMuted/60"
            />
          </div>
          <div className="inline-flex items-center gap-2 px-5 py-3 bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder rounded-lg text-editorial-inkMuted dark:text-editorial-darkInkMuted font-mono text-sm font-medium tabular-nums">
            <Filter className="w-4 h-4" />
            <span>{filteredBundles.length} / {bundles.length}</span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <FilterSelect
            label="카테고리"
            value={selectedCategory}
            onChange={(value) => {
              setSelectedCategory(value);
              resetToFirstPage();
            }}
            options={[
              { value: 'all', label: '모든 카테고리' },
              ...categoryOptions.map(([value, label]) => ({ value, label })),
            ]}
          />
          <FilterSelect
            label="타입"
            value={selectedType}
            onChange={(value) => {
              setSelectedType(value);
              resetToFirstPage();
            }}
            options={[
              { value: 'all', label: '모든 타입' },
              ...typeOptions.map(([value, label]) => ({ value, label })),
            ]}
          />
          <FilterSelect
            label="난이도"
            value={selectedLevel}
            onChange={(value) => {
              setSelectedLevel(value);
              resetToFirstPage();
            }}
            options={[
              { value: 'all', label: '모든 난이도' },
              ...levelOptions.map((level) => ({
                value: String(getBundleLevelDisplay(level, 'ko').value),
                label: getBundleLevelDisplay(level, 'ko').label,
              })),
            ]}
          />
          <FilterSelect
            label="공개 상태"
            value={selectedPublishStatus}
            onChange={(value) => {
              setSelectedPublishStatus(value);
              resetToFirstPage();
            }}
            options={[
              { value: 'all', label: '전체 상태' },
              { value: 'published', label: '공개 중' },
              { value: 'draft', label: '비공개' },
            ]}
          />
          <FilterSelect
            label="접근 권한"
            value={selectedAccessLevel}
            onChange={(value) => {
              setSelectedAccessLevel(value);
              resetToFirstPage();
            }}
            options={[
              { value: 'all', label: '전체 권한' },
              { value: 'free', label: '무료' },
              { value: 'premium', label: '유료' },
            ]}
          />
          <FilterSelect
            label="학습 단어"
            value={selectedStudyWordsStatus}
            onChange={(value) => {
              setSelectedStudyWordsStatus(value as any);
              resetToFirstPage();
            }}
            options={[
              { value: 'all', label: '전체 (모두)' },
              { value: 'unspecified', label: `미지정 (${unspecifiedCount})` },
              { value: 'specified', label: '지정 완료' },
            ]}
          />
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-editorial-border bg-editorial-surface px-5 py-4 text-sm text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 flex-wrap">
            <p>
              조건에 맞는 번들 <span className="font-mono font-semibold text-editorial-ink dark:text-editorial-darkInk tabular-nums">{filteredBundles.length}</span>개
              {filteredBundles.length > 0 && (
                <span className="ml-1 font-mono text-xs tabular-nums">
                  ({Math.min((Math.min(currentPage, totalPages) - 1) * itemsPerPage + 1, filteredBundles.length)}-
                  {Math.min(Math.min(currentPage, totalPages) * itemsPerPage, filteredBundles.length)} 표시)
                </span>
              )}
            </p>
            {unspecifiedCount > 0 && selectedStudyWordsStatus !== 'unspecified' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedStudyWordsStatus('unspecified');
                  resetToFirstPage();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-editorial-secondaryBg/60 dark:bg-editorial-darkSecondaryBg/60 px-3 py-1 text-xs font-semibold text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk border border-editorial-primary/25 dark:border-editorial-darkPrimary/30 hover:bg-editorial-secondaryBg dark:hover:bg-editorial-darkSecondaryBg transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-editorial-primary dark:bg-editorial-darkPrimary animate-pulse" />
                단어 미지정 번들 {unspecifiedCount}개 모아보기
              </button>
            )}
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center justify-center rounded-full border border-editorial-border bg-editorial-surfaceLow px-4 py-1.5 text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
            >
              필터 초기화
            </button>
          )}
        </div>

        {/* Bundles Grid */}
        {filteredBundles.length === 0 ? (
          <div className="bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-dashed border-editorial-border dark:border-editorial-darkBorder p-20 text-center">
            <div className="w-16 h-16 bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh rounded-full flex items-center justify-center mx-auto mb-4">
              <Layers className="w-8 h-8 text-editorial-inkMuted/50 dark:text-editorial-darkInkMuted/50" />
            </div>
            <h3 className="font-editorial text-xl font-semibold text-editorial-ink dark:text-editorial-darkInk">검색 결과가 없습니다</h3>
            <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted mt-2 text-sm">다른 검색어로 시도해 보시겠어요?</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {displayedBundles.map((bundle, index) => (
              <Link 
                key={bundle.id}
                href={`/admin/bundles/${bundle.id}`}
                className="group bg-editorial-surface dark:bg-editorial-darkSurface rounded-lg border border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/60 dark:hover:border-editorial-darkPrimary/60 transition-colors overflow-hidden flex flex-col"
              >
                {/* Thumbnail Area */}
                <div className="relative aspect-video overflow-hidden bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
                  <Image
                    src={bundle.thumbnail_url || '/images/bundle-fallback.webp'}
                    alt={bundle.title}
                    fill
                    className="object-cover animate-in fade-in duration-300 transition-transform group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                    priority={index < 3}
                  />
                  
                  {/* Category Badge */}
                  {bundle.bundle_category && (
                    <div className="absolute top-3 left-3 z-10">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-editorial-surface dark:bg-editorial-darkSurface text-editorial-primary dark:text-editorial-darkPrimary font-sans text-xs font-semibold leading-none border border-editorial-border dark:border-editorial-darkBorder shadow-sm">
                        {bundle.bundle_category.name}
                      </span>
                    </div>
                  )}

                  {/* Level Badge */}
                  <div className="absolute top-3 right-3 z-10">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-editorial-ink/90 text-white font-sans text-xs font-semibold leading-none border border-white/15 shadow-sm">
                      {getBundleLevelDisplay(bundle.level, 'ko').shortLabel}
                    </span>
                  </div>

                  {/* Overlay Link Indicator */}
                  <div className="absolute inset-0 bg-editorial-primary/0 group-hover:bg-editorial-primary/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <div className="bg-editorial-surface/95 dark:bg-editorial-darkSurface/95 backdrop-blur-sm p-3 rounded-full border border-editorial-border dark:border-editorial-darkBorder transform scale-90 group-hover:scale-100 transition-transform">
                      <ExternalLink className="w-5 h-5 text-editorial-primary dark:text-editorial-darkPrimary" />
                    </div>
                  </div>
                </div>

                {/* Content Area */}
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <h3 className="font-editorial text-xl font-semibold text-editorial-ink dark:text-editorial-darkInk line-clamp-1 group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors">
                        {bundle.title}
                      </h3>
                      {bundle.title_en && (
                        <p className="text-xs text-editorial-inkMuted/80 dark:text-editorial-darkInkMuted/80 font-medium line-clamp-1">{bundle.title_en}</p>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-editorial-inkMuted dark:text-editorial-darkInkMuted text-sm line-clamp-2 mb-6 flex-1 leading-relaxed">
                    {bundle.description || '설명이 등록되지 않았습니다.'}
                  </p>

                  <div className="flex items-center justify-between pt-4 border-t border-editorial-border/70 dark:border-editorial-darkBorder gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <div className={`w-2 h-2 rounded-full ${bundle.is_published ? 'bg-editorial-success' : 'bg-editorial-border dark:bg-editorial-darkBorder'}`} />
                      <span className="text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                        {bundle.is_published ? '공개 중' : '비공개'}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${bundle.access_level === 'premium' ? 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted' : 'bg-editorial-success text-white'}`}>
                        {bundle.access_level === 'premium' ? '유료' : '무료'}
                      </span>
                      {(bundle.study_words_count ?? 0) > 0 ? (
                        <span className="rounded-full bg-editorial-tertiaryBg px-2 py-0.5 font-sans text-[11px] font-semibold text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk">
                          단어 {bundle.study_words_count}개
                        </span>
                      ) : (
                        <span className="rounded-full bg-editorial-secondaryBg/80 px-2 py-0.5 text-[11px] font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg/70 dark:text-editorial-darkSecondaryInk">
                          단어 미지정
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs text-editorial-inkMuted/75 dark:text-editorial-darkInkMuted/75 shrink-0 tabular-nums">
                      {formatDate(bundle.created_at)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {filteredBundles.length > itemsPerPage && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              disabled={currentPage <= 1}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted transition hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-40 disabled:hover:border-editorial-border disabled:hover:text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              aria-label="이전 페이지"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {pageNumbers.map((page, index) => {
              if (page === '...') {
                return (
                  <span key={`dots-${index}`} className="flex h-10 w-10 items-center justify-center font-mono text-sm font-semibold text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60">
                    ...
                  </span>
                );
              }

              const isCurrent = page === Math.min(currentPage, totalPages);
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full font-mono text-sm font-semibold transition tabular-nums ${
                    isCurrent
                      ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                      : 'border border-editorial-border bg-editorial-surface text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary'
                  }`}
                >
                  {page}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              disabled={currentPage >= totalPages}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted transition hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-40 disabled:hover:border-editorial-border disabled:hover:text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              aria-label="다음 페이지"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <CategoryManagerModal 
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        onRefresh={refreshBundles}
      />

      <BundleTypeManagerModal 
        isOpen={isTypeModalOpen}
        onClose={() => setIsTypeModalOpen(false)}
        onRefresh={refreshBundles}
      />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <label className="space-y-1.5">
      <span className="ml-1 text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-lg border border-editorial-border bg-editorial-surface px-4 py-2.5 text-sm font-medium text-editorial-ink outline-none transition focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function getPageNumbers(currentPage: number, totalPages: number) {
  const pages: Array<number | '...'> = [];

  if (totalPages <= 7) {
    for (let page = 1; page <= totalPages; page += 1) {
      pages.push(page);
    }
    return pages;
  }

  pages.push(1);
  if (currentPage > 3) pages.push('...');

  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let page = start; page <= end; page += 1) {
    pages.push(page);
  }

  if (currentPage < totalPages - 2) pages.push('...');
  pages.push(totalPages);

  return pages;
}
