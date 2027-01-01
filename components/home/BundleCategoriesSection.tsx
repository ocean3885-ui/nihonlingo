'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { bundleLevelOptions, getBundleLevelDisplay } from '@/lib/bundle-level';
import {
  bundleItemCount,
  estimateBundleMinutes,
  getBundleDescription,
  getBundleImage,
  getBundleTitle,
  getCategoryHref,
  getCategoryKey,
  getCategoryName,
  getCategoryTitle,
} from '@/app/bundles/bundle-utils';
import type { BundleCategoryRow, BundleRow, Language } from '@/app/bundles/types';

const translations = {
  ko: {
    title: 'JLPT 단계별 커리큘럼 & 테마 번들',
    subtitle: '내 수준에 맞는 단계를 선택하고 관심 있는 주제부터 시작하세요.',
    all: '전체',
    viewAll: '모든 번들 보기 →',
    jlptLabel: 'JLPT:',
    free: '무료',
    premium: '프리미엄',
    countSuffix: '개 문장',
    emptyForFilterTitle: '선택한 조건의 공개 번들을 준비 중입니다.',
    emptyForFilterDesc: '다른 카테고리나 JLPT 단계를 선택하거나 전체 번들을 확인해 보세요.',
    resetFilter: '전체 번들 보기',
    emptyAllTitle: '곧 첫 번째 일본어 학습 번들이 공개됩니다.',
    emptyAllDesc: '번들 페이지에서 새 콘텐츠 업데이트를 확인하실 수 있습니다.',
    goToBundles: '번들 페이지로 이동',
  },
  en: {
    title: 'JLPT Curriculum & Themed Bundles',
    subtitle: 'Choose your level and start with a topic that interests you.',
    all: 'All',
    viewAll: 'View all bundles →',
    jlptLabel: 'JLPT:',
    free: 'Free',
    premium: 'Premium',
    countSuffix: ' sentences',
    emptyForFilterTitle: 'Published bundles for this filter are coming soon.',
    emptyForFilterDesc: 'Try another category or JLPT level, or browse all available bundles.',
    resetFilter: 'Show all bundles',
    emptyAllTitle: 'Our first Japanese learning bundles are coming soon.',
    emptyAllDesc: 'Check the bundles page for newly published content.',
    goToBundles: 'Go to bundles',
  },
};

export default function BundleCategoriesSection({
  categories,
  bundles,
  lang = 'ko',
}: {
  categories: BundleCategoryRow[];
  bundles: BundleRow[];
  lang?: Language;
}) {
  const t = translations[lang];
  const [selectedCategoryKey, setSelectedCategoryKey] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);

  const activeCategory = selectedCategoryKey
    ? categories.find((category) => getCategoryKey(category) === selectedCategoryKey) ?? null
    : null;
  const hasActiveFilter = selectedCategoryKey !== null || selectedLevel !== null;

  const filteredBundles = bundles
    .filter((bundle) => {
      if (
        selectedCategoryKey !== null &&
        getCategoryKey(bundle.bundle_category) !== selectedCategoryKey
      ) {
        return false;
      }
      if (
        selectedLevel !== null &&
        getBundleLevelDisplay(bundle.level, lang).value !== selectedLevel
      ) {
        return false;
      }
      return true;
    })
    .slice(0, 8);

  const viewAllHref = activeCategory ? getCategoryHref(activeCategory, lang) : '/bundles';
  const viewAllLabel = activeCategory
    ? lang === 'ko'
      ? `${getCategoryTitle(activeCategory, lang)} 전체 보기 →`
      : `View all ${getCategoryTitle(activeCategory, lang)} →`
    : t.viewAll;

  const handleResetFilters = () => {
    setSelectedCategoryKey(null);
    setSelectedLevel(null);
  };

  return (
    <section
      id="bundles"
      className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 py-10 sm:py-12"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[36px] lg:leading-[46px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep">
            {t.title}
          </h2>
          <p className="text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
            {t.subtitle}
          </p>
        </div>

        <Link
          href={viewAllHref}
          className="text-sm font-semibold text-editorial-primary dark:text-editorial-darkPrimary hover:underline shrink-0 w-fit"
        >
          {viewAllLabel}
        </Link>
      </div>

      {/* Primary Filter Pills: Real DB Bundle Categories */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-3">
        <button
          type="button"
          aria-pressed={selectedCategoryKey === null}
          onClick={() => setSelectedCategoryKey(null)}
          className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
            selectedCategoryKey === null
              ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
          }`}
        >
          {t.all}
        </button>
        {categories.map((category) => {
          const categoryKey = getCategoryKey(category);
          const isActive = selectedCategoryKey === categoryKey;
          return (
            <button
              key={categoryKey}
              type="button"
              aria-pressed={isActive}
              onClick={() =>
                setSelectedCategoryKey((prev) => (prev === categoryKey ? null : categoryKey))
              }
              className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
                  : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
              }`}
            >
              {getCategoryTitle(category, lang)}
            </button>
          );
        })}
      </div>

      {/* Secondary Compact Filter Row: Factual JLPT Level Codes */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted mr-1">
          {t.jlptLabel}
        </span>
        <button
          type="button"
          aria-pressed={selectedLevel === null}
          onClick={() => setSelectedLevel(null)}
          className={`rounded-full border px-3 py-1 font-sans text-xs transition-colors ${
            selectedLevel === null
              ? 'border-editorial-secondaryInk/50 bg-editorial-secondaryBg font-semibold text-editorial-secondaryInk dark:border-editorial-darkSecondaryInk/50 dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
              : 'border-editorial-border/80 bg-editorial-surface font-medium text-editorial-inkMuted hover:border-editorial-primary/50 hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary/50 dark:hover:text-editorial-darkPrimary'
          }`}
        >
          {t.all}
        </button>
        {bundleLevelOptions.map((option) => {
          const isActive = selectedLevel === option.value;
          const levelDisplay = getBundleLevelDisplay(option.value, lang);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              onClick={() =>
                setSelectedLevel((prev) => (prev === option.value ? null : option.value))
              }
              className={`rounded-full border px-3 py-1 font-sans text-xs transition-colors ${
                isActive
                  ? 'border-editorial-secondaryInk/50 bg-editorial-secondaryBg font-semibold text-editorial-secondaryInk dark:border-editorial-darkSecondaryInk/50 dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
                  : 'border-editorial-border/80 bg-editorial-surface font-medium text-editorial-inkMuted hover:border-editorial-primary/50 hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary/50 dark:hover:text-editorial-darkPrimary'
              }`}
            >
              {levelDisplay.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Live Bundle Cards or Clean Empty State */}
      {filteredBundles.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 items-stretch">
          {filteredBundles.map((bundle, index) => {
            const levelInfo = getBundleLevelDisplay(bundle.level, lang);
            const title = getBundleTitle(bundle, lang);
            const description = getBundleDescription(bundle, lang);
            const isPremium = bundle.access_level === 'premium';
            const categoryLabel = bundle.bundle_category
              ? getCategoryName(bundle, lang)
              : null;

            return (
              <Link
                key={bundle.id}
                href={`/bundles/${bundle.id}`}
                className="group overflow-hidden rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/60 dark:hover:border-editorial-darkPrimary/60 flex flex-col h-full transition-colors"
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
                  <Image
                    src={getBundleImage(bundle, index)}
                    alt={title}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk font-sans text-xs font-semibold leading-tight">
                          {levelInfo.shortLabel}
                        </span>
                        {categoryLabel && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted font-sans text-xs font-medium leading-tight border border-editorial-border/70 dark:border-editorial-darkBorder">
                            {categoryLabel}
                          </span>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-sans text-xs font-semibold leading-tight ${
                          isPremium
                            ? 'bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                            : 'bg-editorial-success text-white'
                        }`}
                      >
                        {isPremium ? t.premium : t.free}
                      </span>
                    </div>

                    <h3 className="font-editorial text-base sm:text-[17px] font-semibold text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors break-keep line-clamp-1">
                      {title}
                    </h3>

                    <p className="text-xs sm:text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted line-clamp-2 break-keep">
                      {description}
                    </p>
                  </div>

                  <span className="font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    <span className="font-mono tabular-nums">{bundleItemCount(bundle)}</span>
                    {t.countSuffix}
                    {' · '}
                    {lang === 'ko' ? (
                      <>
                        약 <span className="font-mono tabular-nums">{estimateBundleMinutes(bundleItemCount(bundle))}</span>분
                      </>
                    ) : (
                      <>
                        <span className="font-mono tabular-nums">{estimateBundleMinutes(bundleItemCount(bundle))}</span> min
                      </>
                    )}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-10 text-center dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
          <p className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {hasActiveFilter && bundles.length > 0
              ? t.emptyForFilterTitle
              : t.emptyAllTitle}
          </p>
          <p className="mt-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            {hasActiveFilter && bundles.length > 0
              ? t.emptyForFilterDesc
              : t.emptyAllDesc}
          </p>
          <div className="mt-5">
            {hasActiveFilter && bundles.length > 0 ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center rounded-full bg-editorial-primary px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
              >
                {t.resetFilter}
              </button>
            ) : (
              <Link
                href="/bundles"
                className="inline-flex items-center justify-center rounded-full border border-editorial-border bg-editorial-surface px-6 py-2.5 text-sm font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk"
              >
                {t.goToBundles}
              </Link>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
