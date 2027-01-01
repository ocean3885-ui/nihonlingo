'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown, Play } from 'lucide-react';
import { BundleLearningMetrics, getHomeLearningActionLabel } from './BundleLearningMetrics';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import type { ActiveLearningBundle } from '@/lib/supabase/services/bundle-progress';

type DisplayLanguage = 'ko' | 'en';

const copy = {
  ko: {
    title: '진행 중인 번들',
    subtitle: '이어서 학습하기 외의 진행 중인 번들을 한곳에 모았어요.',
    viewAll: '전체 보기',
    collapse: '접기',
    continue: '계속하기',
    bundleDetails: '번들 상세',
    completedItems: (completed: number, total: number) => `${completed} / ${total} 완료`,
    emptyTitle: '진행 중인 번들이 없습니다',
    emptyDescription: '관심 있는 번들을 선택하고 학습을 시작하면 여기에 표시됩니다.',
    fallbackCategory: '학습 번들',
    fallbackTitle: '제목 없는 번들',
    lastStudied: '최근 학습',
    today: '오늘',
    yesterday: '어제',
    daysAgo: (days: number) => `${days}일 전`,
  },
  en: {
    title: 'Active Bundles',
    subtitle: 'Keep the rest of your started bundles within reach.',
    viewAll: 'View all',
    collapse: 'Collapse',
    continue: 'Continue',
    bundleDetails: 'Bundle details',
    completedItems: (completed: number, total: number) => `${completed} of ${total} completed`,
    emptyTitle: 'No active bundles yet',
    emptyDescription: 'Start learning from a bundle and it will appear here.',
    fallbackCategory: 'Learning Bundle',
    fallbackTitle: 'Untitled Bundle',
    lastStudied: 'Last studied',
    today: 'Today',
    yesterday: 'Yesterday',
    daysAgo: (days: number) => `${days} days ago`,
  },
};

const PREVIEW_COUNT = 4;
const EXPANDED_COUNT = 10;

export function ActiveBundlesSection({
  bundles,
  featuredBundleId,
  language,
}: {
  bundles: ActiveLearningBundle[];
  featuredBundleId?: string | null;
  language: DisplayLanguage;
}) {
  const t = copy[language];
  const [showAll, setShowAll] = useState(false);
  const displayBundles = useMemo(
    () => bundles.filter((item) => item.bundle.id !== featuredBundleId),
    [bundles, featuredBundleId],
  );
  const visibleBundles = useMemo(
    () => displayBundles.slice(0, showAll ? EXPANDED_COUNT : PREVIEW_COUNT),
    [displayBundles, showAll],
  );
  const hasMore = displayBundles.length > PREVIEW_COUNT;

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.title}</h2>
          <p className="mt-1 font-sans text-xs sm:text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.subtitle}</p>
        </div>
        {hasMore && (
          <button
            type="button"
            onClick={() => setShowAll((value) => !value)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs sm:text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
          >
            <span>{showAll ? t.collapse : t.viewAll}</span>
            <ChevronDown className={`h-4 w-4 transition-transform ${showAll ? 'rotate-180' : ''}`} />
          </button>
        )}
      </div>

      {displayBundles.length === 0 ? (
        <div className="mt-3.5 rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-6 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
          <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.emptyTitle}</h3>
          <p className="mt-1.5 font-sans text-sm leading-6 text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.emptyDescription}</p>
        </div>
      ) : (
        <div className="mt-3.5 overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
          <div className="divide-y divide-editorial-border/70 dark:divide-editorial-darkBorder/70">
            {visibleBundles.map((item) => (
              <ActiveBundleRow key={item.interaction.id} item={item} language={language} />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function ActiveBundleRow({
  item,
  language,
}: {
  item: ActiveLearningBundle;
  language: DisplayLanguage;
}) {
  const t = copy[language];
  const title = language === 'ko'
    ? item.bundle.title || item.bundle.title_en || t.fallbackTitle
    : item.bundle.title_en || item.bundle.title || t.fallbackTitle;
  const categoryName = language === 'ko'
    ? item.bundle.bundle_category?.name || item.bundle.bundle_category?.name_en || item.bundle.bundle_type?.name || t.fallbackCategory
    : item.bundle.bundle_category?.name_en || item.bundle.bundle_category?.name || item.bundle.bundle_type?.name || t.fallbackCategory;
  const imageSrc = item.bundle.thumbnail_url || '/images/bundle-fallback.webp';
  const lastStudied = formatRelativeStudyDate(item.interaction.last_studied_at, language);
  const level = getBundleLevelDisplay(item.bundle.level, language);
  const href = item.learning.action === 'details' ? `/bundles/${item.bundle.id}?from=learn` : item.learning.href;

  return (
    <article
      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:p-4 transition-colors hover:bg-editorial-surfaceLow/70 dark:hover:bg-editorial-darkSurfaceHigh/50"
    >
      {/* Left Thumbnail + Content */}
      <div className="flex flex-1 min-w-0 items-start sm:items-center gap-3 sm:gap-4">
        <Link href={`/bundles/${item.bundle.id}?from=learn`} className="relative block aspect-[16/10] w-24 sm:w-28 md:w-32 shrink-0 overflow-hidden rounded-md bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
          <Image
            src={imageSrc}
            alt={title}
            fill
            className="object-cover transition duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 96px, 128px"
          />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-editorial-border/70 bg-editorial-surfaceLow px-2 py-0.5 font-sans text-[11px] font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
              {categoryName}
            </span>
            <span
              className="rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-sans text-[11px] font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk"
              title={level.label}
            >
              {level.shortLabel}
            </span>
            {lastStudied && (
              <span className="font-sans text-xs font-medium text-editorial-inkMuted/75 dark:text-editorial-darkInkMuted/75">
                · {t.lastStudied}: {lastStudied}
              </span>
            )}
          </div>
          <h3 className="mt-1 truncate font-editorial text-base sm:text-lg font-semibold text-editorial-ink transition-colors group-hover:text-editorial-primary dark:text-editorial-darkInk dark:group-hover:text-editorial-darkPrimary">
            <Link href={`/bundles/${item.bundle.id}?from=learn`}>{title}</Link>
          </h3>
          <BundleLearningMetrics learning={item.learning} language={language} />
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap justify-end gap-2 sm:flex-col">
        <Link
          href={href}
          className="inline-flex shrink-0 min-h-9 items-center justify-center gap-1.5 rounded-full bg-editorial-primary px-4 py-1.5 font-sans text-xs font-semibold text-white transition-colors hover:bg-editorial-primaryHover active:scale-95 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90 whitespace-nowrap"
        >
          <Play className="h-3.5 w-3.5 fill-current" />
          <span>{getHomeLearningActionLabel(item.learning.action, language)}</span>
        </Link>
        {item.learning.action !== 'details' && (
          <Link
            href={`/bundles/${item.bundle.id}?from=learn`}
            className="inline-flex min-h-9 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary whitespace-nowrap"
          >
            {t.bundleDetails}
          </Link>
        )}
      </div>
    </article>
  );
}

function formatRelativeStudyDate(value: string | null | undefined, language: DisplayLanguage) {
  if (!value) return null;
  const t = copy[language];

  const studiedAt = new Date(value);
  if (Number.isNaN(studiedAt.getTime())) return null;

  const now = new Date();
  const diffMs = now.getTime() - studiedAt.getTime();
  const diffDays = Math.floor(diffMs / 86_400_000);

  if (diffDays <= 0) return t.today;
  if (diffDays === 1) return t.yesterday;
  if (diffDays < 7) return t.daysAgo(diffDays);

  return studiedAt.toLocaleDateString(language === 'ko' ? 'ko-KR' : 'en', {
    month: 'short',
    day: 'numeric',
  });
}
