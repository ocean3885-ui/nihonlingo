'use client';

import { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { bundleLevelOptions, getBundleLevelDisplay } from '@/lib/bundle-level';
import { BundlesHero } from './BundlesHero';
import { BundleRowCard } from './BundleRowCard';
import { categoryStyles } from '../bundle-data';
import {
  bundleItemCount,
  getCategoryKey,
  getCategoryTitle,
  getBundleTitle,
  getBundleDescription,
  slugifyCategory,
  isCategorySlugMatch,
} from '../bundle-utils';
import type { BundleCategoryRow, BundleCopy, BundleProgressSnapshot, BundleRow, Language } from '../types';

type BundleProgressStatus = 'in_progress' | 'not_started' | 'completed';

function getProgressStatus(progress?: BundleProgressSnapshot | null): BundleProgressStatus {
  const ratio = Number(progress?.progress_ratio || 0);

  if (progress?.is_completed || ratio >= 1) {
    return 'completed';
  }

  if (progress?.is_started || ratio > 0) {
    return 'in_progress';
  }

  return 'not_started';
}

export function ExploreBundlesClient({
  bundles,
  categories,
  bundleProgress,
  isLoggedIn,
  copy,
  language,
  initialCategory = 'all',
}: {
  bundles: BundleRow[];
  categories: BundleCategoryRow[];
  bundleProgress: BundleProgressSnapshot[];
  isLoggedIn: boolean;
  copy: BundleCopy;
  language: Language;
  initialCategory?: string;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [selectedLevel, setSelectedLevel] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [sortBy, setSortBy] = useState('latest');
  const [currentPage, setCurrentPage] = useState(1);

  const handleCategoryChange = (catKey: string) => {
    setActiveCategory(catKey);
    setCurrentPage(1);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (catKey === 'all') {
        url.searchParams.delete('category');
      } else {
        const matched = categories.find((c) => getCategoryKey(c) === catKey);
        const slug = matched ? slugifyCategory(matched, language) : catKey;
        url.searchParams.set('category', slug);
      }
      const newRelativePath = url.pathname + (url.search ? url.search : '');
      window.history.pushState(null, '', newRelativePath);
    }
  };

  useEffect(() => {
    if (initialCategory) {
      setActiveCategory(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const catParam = params.get('category');
      if (catParam) {
        const matched = categories.find((c) => isCategorySlugMatch(c, catParam));
        setActiveCategory(matched ? getCategoryKey(matched) : 'all');
      } else {
        setActiveCategory('all');
      }
      setCurrentPage(1);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [categories]);

  const itemsPerPage = 6;

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();

    bundles.forEach((bundle) => {
      const categoryKey = getCategoryKey(bundle.bundle_category);
      counts.set(categoryKey, (counts.get(categoryKey) || 0) + 1);
    });

    return counts;
  }, [bundles]);

  const progressByBundleId = useMemo(
    () => new Map(bundleProgress.map((progress) => [progress.bundle_id, progress])),
    [bundleProgress],
  );

  // Filtered & Sorted Bundles
  const processedBundles = useMemo(() => {
    let result = [...bundles];

    // 1. Category Filter
    if (activeCategory !== 'all') {
      result = result.filter(
        (b) => getCategoryKey(b.bundle_category) === activeCategory
      );
    }

    // 2. Search Filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((b) => {
        const title = getBundleTitle(b, language).toLowerCase();
        const desc = getBundleDescription(b, language).toLowerCase();
        const titleEn = (b.title_en || '').toLowerCase();
        const descEn = (b.description_en || '').toLowerCase();
        return title.includes(q) || desc.includes(q) || titleEn.includes(q) || descEn.includes(q);
      });
    }

    // 3. Level Filter
    if (selectedLevel) {
      result = result.filter(
        (b) => String(getBundleLevelDisplay(b.level, language).value) === selectedLevel
      );
    }

    // 4. Progress Status Filter (logged-in users only)
    if (isLoggedIn && selectedStatus) {
      result = result.filter(
        (b) => getProgressStatus(progressByBundleId.get(b.id)) === selectedStatus
      );
    }

    // 5. Sorting
    result.sort((a, b) => {
      const dateA = new Date(a.created_at || 0).getTime();
      const dateB = new Date(b.created_at || 0).getTime();

      if (sortBy === 'latest') {
        return dateB - dateA;
      } else if (sortBy === 'oldest') {
        return dateA - dateB;
      }
      return 0;
    });

    return result;
  }, [bundles, activeCategory, searchQuery, selectedLevel, selectedStatus, sortBy, language, isLoggedIn, progressByBundleId]);

  // Pagination Calculations
  const totalItems = processedBundles.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  
  const displayedBundles = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return processedBundles.slice(startIndex, startIndex + itemsPerPage);
  }, [processedBundles, currentPage, itemsPerPage]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Generate page numbers logic
  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) {
        pages.push('...');
      }
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) {
        pages.push('...');
      }
      pages.push(totalPages);
    }
    return pages;
  }, [currentPage, totalPages]);

  const totalSentences = useMemo(
    () => bundles.reduce((sum, bundle) => sum + bundleItemCount(bundle), 0),
    [bundles],
  );

  return (
    <div className="space-y-4 md:space-y-5">
      {/* Compact Editorial Header with Search */}
      <BundlesHero
        copy={copy}
        language={language}
        searchQuery={searchQuery}
        setSearchQuery={(q) => {
          setSearchQuery(q);
          setCurrentPage(1);
        }}
        totalBundles={bundles.length}
        totalCategories={categories.length}
        totalSentences={totalSentences}
      />

      {/* Category Tabs & Sort Filter */}
      <div className="border-b border-editorial-border/80 pb-5 dark:border-editorial-darkBorder">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Horizontal tabs */}
          <div className="hidden flex-wrap items-center gap-2 md:flex">
            {/* "All" Tab */}
            <button
              onClick={() => handleCategoryChange('all')}
              className={`rounded-full px-4 py-2 font-sans text-xs font-semibold md:text-sm transition-colors duration-200 ${
                activeCategory === 'all'
                  ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                  : 'border border-editorial-border bg-editorial-surfaceLow text-editorial-ink hover:border-editorial-primary/50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50'
              }`}
            >
              <span>{language === 'ko' ? '전체' : 'All'}</span>
              <span className={`ml-2 rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                activeCategory === 'all'
                  ? 'bg-white/20 text-white dark:bg-editorial-darkPrimaryInk/15 dark:text-editorial-darkPrimaryInk'
                  : 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
              }`}>
                {bundles.length}
              </span>
            </button>

            {/* Categories Tabs */}
            {categories.map((category) => {
              const catKey = getCategoryKey(category);
              const title = getCategoryTitle(category, language);
              const isActive = activeCategory === catKey;
              const categoryCount = categoryCounts.get(catKey) || 0;

              return (
                <button
                  key={catKey}
                  onClick={() => handleCategoryChange(catKey)}
                  className={`rounded-full px-4 py-2 font-sans text-xs font-semibold md:text-sm transition-colors duration-200 ${
                    isActive
                      ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                      : 'border border-editorial-border bg-editorial-surfaceLow text-editorial-ink hover:border-editorial-primary/50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50'
                  }`}
                >
                  <span>{title}</span>
                  <span className={`ml-2 rounded-full px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white dark:bg-editorial-darkPrimaryInk/15 dark:text-editorial-darkPrimaryInk'
                      : 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
                  }`}>
                    {categoryCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Filters & Sort Dropdown */}
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow/80 p-2 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface md:flex md:flex-wrap md:items-center md:justify-end md:border-0 md:bg-transparent md:p-0 dark:md:bg-transparent">
            <div className="relative md:hidden">
              <label htmlFor="bundle-category-filter" className="mb-1 block font-sans text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {language === 'ko' ? '카테고리' : 'Category'}
              </label>
              <select
                id="bundle-category-filter"
                value={activeCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="h-10 w-full appearance-none rounded-lg border border-editorial-border bg-editorial-surface pl-3 pr-8 font-sans text-xs font-semibold text-editorial-ink outline-none transition-colors hover:border-editorial-primary/50 focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/40"
                aria-label={language === 'ko' ? '카테고리 필터' : 'Category filter'}
              >
                <option value="all">{language === 'ko' ? `전체 (${bundles.length})` : `All (${bundles.length})`}</option>
                {categories.map((category) => {
                  const catKey = getCategoryKey(category);
                  const title = getCategoryTitle(category, language);
                  const categoryCount = categoryCounts.get(catKey) || 0;

                  return (
                    <option key={catKey} value={catKey}>
                      {title} ({categoryCount})
                    </option>
                  );
                })}
              </select>
              <div className="pointer-events-none absolute bottom-0 right-0 flex h-10 items-center pr-2.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <ChevronDown className="h-4 w-4" />
              </div>
            </div>
            <div className="relative">
              <label htmlFor="bundle-level-filter" className="mb-1 block font-sans text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted md:sr-only">
                {language === 'ko' ? '난이도' : 'Level'}
              </label>
              <select
                id="bundle-level-filter"
                value={selectedLevel}
                onChange={(e) => {
                  setSelectedLevel(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 w-full appearance-none rounded-lg border border-editorial-border bg-editorial-surface pl-3 pr-8 font-sans text-xs font-semibold text-editorial-ink outline-none transition-colors hover:border-editorial-primary/50 focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/40 md:w-auto md:text-sm"
                aria-label={language === 'ko' ? '난이도 필터' : 'Level filter'}
              >
                <option value="">{language === 'ko' ? '모든 난이도' : 'All levels'}</option>
                {bundleLevelOptions.map((option) => (
                  <option key={option.value} value={String(option.value)}>
                    {getBundleLevelDisplay(option.value, language).shortLabel}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute bottom-0 right-0 flex h-10 items-center pr-2.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <ChevronDown className="h-4 w-4" />
              </div>
            </div>
            {isLoggedIn && (
              <div className="relative">
                <label htmlFor="bundle-status-filter" className="mb-1 block font-sans text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted md:sr-only">
                  {language === 'ko' ? '진행단계' : 'Status'}
                </label>
                <select
                  id="bundle-status-filter"
                  value={selectedStatus}
                  onChange={(e) => {
                    setSelectedStatus(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-10 w-full appearance-none rounded-lg border border-editorial-border bg-editorial-surface pl-3 pr-8 font-sans text-xs font-semibold text-editorial-ink outline-none transition-colors hover:border-editorial-primary/50 focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/40 md:w-auto md:text-sm"
                  aria-label={language === 'ko' ? '진행단계 필터' : 'Progress status filter'}
                >
                  <option value="">{language === 'ko' ? '모든 진행단계' : 'All statuses'}</option>
                  <option value="in_progress">{language === 'ko' ? '진행 중' : 'In Progress'}</option>
                  <option value="not_started">{language === 'ko' ? '시작 전' : 'Not Started'}</option>
                  <option value="completed">{language === 'ko' ? '완료' : 'Completed'}</option>
                </select>
                <div className="pointer-events-none absolute bottom-0 right-0 flex h-10 items-center pr-2.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  <ChevronDown className="h-4 w-4" />
                </div>
              </div>
            )}
            <div className="relative">
              <label htmlFor="bundle-sort-filter" className="mb-1 block font-sans text-[11px] font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted md:sr-only">
                {language === 'ko' ? '정렬' : 'Sort'}
              </label>
              <select
                id="bundle-sort-filter"
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 w-full appearance-none rounded-lg border border-editorial-border bg-editorial-surface pl-3 pr-8 font-sans text-xs font-semibold text-editorial-ink outline-none transition-colors hover:border-editorial-primary/50 focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50 dark:focus:border-editorial-darkPrimary dark:focus:ring-editorial-darkSecondaryBg/40 md:w-auto md:text-sm"
                aria-label={language === 'ko' ? '정렬 기준' : 'Sort bundles'}
              >
                <option value="latest">{language === 'ko' ? '최신순' : 'Latest'}</option>
                <option value="oldest">{language === 'ko' ? '오래된순' : 'Oldest'}</option>
              </select>
              <div className="pointer-events-none absolute bottom-0 right-0 flex h-10 items-center pr-2.5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                <ChevronDown className="h-4 w-4" />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <p className="font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted md:text-sm">
            {language === 'ko' ? (
              <>
                <span className="font-mono tabular-nums font-semibold text-editorial-ink dark:text-editorial-darkInk">{totalItems}</span>
                {' / '}
                <span className="font-mono tabular-nums">{bundles.length}</span>
                개 번들
              </>
            ) : (
              <>
                <span className="font-mono tabular-nums font-semibold text-editorial-ink dark:text-editorial-darkInk">{totalItems}</span>
                {' / '}
                <span className="font-mono tabular-nums">{bundles.length}</span>{' '}
                {copy.bundles}
              </>
            )}
          </p>
        </div>
      </div>

      {/* Bundles List */}
      <div className="space-y-6">
        {displayedBundles.length > 0 ? (
          displayedBundles.map((bundle, index) => {
            // Find style index for this category
            const catIndex = categories.findIndex(
              (c) => getCategoryKey(c) === getCategoryKey(bundle.bundle_category)
            );
            const style =
              catIndex !== -1
                ? categoryStyles[catIndex % categoryStyles.length]
                : categoryStyles[0];

            return (
              <BundleRowCard
                key={bundle.id}
                bundle={bundle}
                language={language}
                categoryStyle={style}
                progress={isLoggedIn ? progressByBundleId.get(bundle.id) || null : null}
                isLoggedIn={isLoggedIn}
                priority={index < 2}
                onSelectCategory={handleCategoryChange}
              />
            );
          })
        ) : (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 py-20 text-center dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
            <p className="font-sans text-sm font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {language === 'ko' ? '일치하는 번들이 없습니다.' : 'No bundles found.'}
            </p>
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-6">
          {/* Previous Button */}
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-40 disabled:hover:border-editorial-border disabled:hover:text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          {/* Page Numbers */}
          {pageNumbers.map((page, idx) => {
            if (page === '...') {
              return (
                <span
                  key={`dots-${idx}`}
                  className="flex h-9 w-9 items-center justify-center font-mono text-sm font-medium text-editorial-inkMuted/60 dark:text-editorial-darkInkMuted/60"
                >
                  ...
                </span>
              );
            }

            const isCurrent = page === currentPage;
            return (
              <button
                key={`page-${page}`}
                onClick={() => handlePageChange(Number(page))}
                className={`flex h-9 w-9 items-center justify-center rounded-full font-mono text-sm font-semibold tabular-nums transition-colors ${
                  isCurrent
                    ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                    : 'border border-editorial-border bg-editorial-surface text-editorial-inkMuted hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary'
                }`}
              >
                {page}
              </button>
            );
          })}

          {/* Next Button */}
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-40 disabled:hover:border-editorial-border disabled:hover:text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
