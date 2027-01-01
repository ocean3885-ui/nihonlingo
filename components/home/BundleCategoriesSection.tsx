'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import {
  bundleItemCount,
  getBundleDescription,
  getBundleImage,
  getBundleTitle,
  getCategoryHref,
  getCategoryKey,
  getCategoryName,
  getCategoryTitle,
} from '@/app/bundles/bundle-utils';
import type { BundleCategoryRow, BundleRow, Language } from '@/app/bundles/types';

type JlptStage = {
  level: number;
  ko: string;
  en: string;
};

const jlptStages: JlptStage[] = [
  { level: 1, ko: '입문 · 히라가나', en: 'Beginner · Kana' },
  { level: 2, ko: 'N5 · 기초 회화', en: 'N5 · Basics' },
  { level: 3, ko: 'N4 · 일상 여행', en: 'N4 · Daily & Travel' },
  { level: 4, ko: 'N3 · 스토리', en: 'N3 · Stories' },
  { level: 5, ko: 'N2 · 비즈니스', en: 'N2 · Business' },
  { level: 6, ko: 'N1 · 고급 독해', en: 'N1 · Advanced' },
];

const translations = {
  ko: {
    title: 'JLPT 단계별 커리큘럼 & 테마 번들',
    subtitle: '내 수준에 맞는 단계를 선택하고 관심 있는 주제부터 시작하세요.',
    all: '전체',
    viewAll: '모든 번들 보기 →',
    browseThemes: '테마별 둘러보기:',
    free: '무료',
    premium: '프리미엄',
    countSuffix: '개 문장',
    emptyForLevelTitle: '선택한 단계의 공개 번들을 준비 중입니다.',
    emptyForLevelDesc: '다른 JLPT 단계를 선택하거나 전체 번들을 확인해 보세요.',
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
    browseThemes: 'Browse by theme:',
    free: 'Free',
    premium: 'Premium',
    countSuffix: ' sentences',
    emptyForLevelTitle: 'Published bundles for this level are coming soon.',
    emptyForLevelDesc: 'Try another JLPT level or browse all available bundles.',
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
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);

  const filteredBundles = (
    selectedLevel === null
      ? bundles
      : bundles.filter((bundle) => getBundleLevelDisplay(bundle.level, lang).value === selectedLevel)
  ).slice(0, 4);

  return (
    <section
      id="bundles"
      className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 py-16 sm:py-20"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[36px] lg:leading-[46px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep">
            {t.title}
          </h2>
          <p className="text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
            {t.subtitle}
          </p>
        </div>

        <Link
          href="/bundles"
          className="text-sm font-semibold text-editorial-primary dark:text-editorial-darkPrimary hover:underline shrink-0 w-fit"
        >
          {t.viewAll}
        </Link>
      </div>

      {/* All + 6-Stage JLPT Pills */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-5">
        <button
          type="button"
          aria-pressed={selectedLevel === null}
          onClick={() => setSelectedLevel(null)}
          className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
            selectedLevel === null
              ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
          }`}
        >
          {t.all}
        </button>
        {jlptStages.map((stage) => {
          const isActive = selectedLevel === stage.level;
          return (
            <button
              key={stage.level}
              type="button"
              aria-pressed={isActive}
              onClick={() =>
                setSelectedLevel((prev) => (prev === stage.level ? null : stage.level))
              }
              className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
                  : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
              }`}
            >
              {stage[lang]}
            </button>
          );
        })}
      </div>

      {/* Live DB Category Quick Links */}
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-8">
          <span className="text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted mr-1">
            {t.browseThemes}
          </span>
          {categories.map((category) => (
            <Link
              key={getCategoryKey(category)}
              href={getCategoryHref(category, lang)}
              className="rounded-full border border-editorial-border/80 bg-editorial-surface px-3 py-1 text-xs font-medium text-editorial-inkMuted transition-colors hover:border-editorial-primary/60 hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary/60 dark:hover:text-editorial-darkPrimary"
            >
              {getCategoryTitle(category, lang)}
            </Link>
          ))}
        </div>
      )}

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

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="flex flex-col gap-2.5">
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

                    <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors break-keep line-clamp-1">
                      {title}
                    </h3>

                    <p className="text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted line-clamp-2 break-keep">
                      {description}
                    </p>
                  </div>

                  <span className="font-mono text-xs sm:text-[13px] font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted tabular-nums">
                    {bundleItemCount(bundle)}
                    {t.countSuffix}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-10 text-center dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
          <p className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
            {selectedLevel !== null && bundles.length > 0
              ? t.emptyForLevelTitle
              : t.emptyAllTitle}
          </p>
          <p className="mt-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            {selectedLevel !== null && bundles.length > 0
              ? t.emptyForLevelDesc
              : t.emptyAllDesc}
          </p>
          <div className="mt-5">
            {selectedLevel !== null && bundles.length > 0 ? (
              <button
                type="button"
                onClick={() => setSelectedLevel(null)}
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
