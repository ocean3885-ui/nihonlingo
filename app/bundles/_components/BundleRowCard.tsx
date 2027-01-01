import Image from 'next/image';
import Link from 'next/link';
import { Clock, BookOpen, ArrowRight, FileText, Lock, Headphones, PenLine, Star } from 'lucide-react';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import type { BundleProgressSnapshot, BundleRow, Language } from '../types';
import {
  getBundleDescription,
  getBundleImage,
  getBundleTitle,
  getCategoryName,
  getCategoryKey,
  getCategoryHref,
  bundleItemCount,
  estimateBundleMinutes,
} from '../bundle-utils';

export function BundleRowCard({
  bundle,
  language,
  categoryStyle,
  progress,
  isLoggedIn = false,
  priority = false,
  onSelectCategory,
}: {
  bundle: BundleRow;
  language: Language;
  categoryStyle: { color: string; iconColor: string };
  progress?: BundleProgressSnapshot | null;
  isLoggedIn?: boolean;
  priority?: boolean;
  onSelectCategory?: (categoryKey: string) => void;
}) {
  const title = getBundleTitle(bundle, language);
  const description = getBundleDescription(bundle, language);
  const image = getBundleImage(bundle, 0);
  const level = getBundleLevelDisplay(bundle.level, language);
  const lessonsCount = bundleItemCount(bundle);
  const wordsCount = bundle.study_words_count ?? 0;
  const minutes = estimateBundleMinutes(lessonsCount);
  const duration = language === 'ko' ? `약 ${minutes}분` : `${minutes} min`;
  const categoryName = getCategoryName(bundle, language);
  const isPremium = bundle.access_level === 'premium';
  const progressPercent = getProgressPercent(progress);
  const progressBadge = isLoggedIn ? getProgressBadge(progress, progressPercent, language) : null;
  const progressLabel = language === 'ko' ? '전체 진행률' : 'Overall progress';

  const primaryButtonLabel = (() => {
    if (progress?.is_completed) {
      return language === 'ko' ? '다시 학습' : 'Review';
    }
    if (progress?.is_started || progressPercent > 0) {
      return language === 'ko' ? '이어서 학습' : 'Continue';
    }
    return language === 'ko' ? '학습 시작' : 'Start Learning';
  })();

  const secondaryButtonLabel = language === 'ko' ? '상세보기' : 'View Details';

  const handleCategoryClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (bundle.bundle_category) {
      if (onSelectCategory) {
        onSelectCategory(getCategoryKey(bundle.bundle_category));
      } else {
        window.location.href = getCategoryHref(bundle.bundle_category, language);
      }
    }
  };

  return (
    <div className="group flex flex-col gap-6 rounded-lg border border-editorial-border bg-editorial-surface p-5 transition-colors duration-200 hover:border-editorial-primary/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:hover:border-editorial-darkPrimary/60 md:flex-row md:items-center">
      {/* Thumbnail Image */}
      <div className="relative aspect-[1.5/1] w-full shrink-0 overflow-hidden rounded-md bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh md:w-[240px] lg:w-[280px]">
        <Image
          src={image}
          alt={title}
          fill
          priority={priority}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 280px"
        />
      </div>

      {/* Content Area */}
      <div className="flex flex-1 flex-col justify-between self-stretch py-1">
        <div>
          {/* Category Tag */}
          <div className="flex flex-wrap items-center gap-2">
            {bundle.bundle_category ? (
              <button
                type="button"
                onClick={handleCategoryClick}
                className={`rounded-full px-3 py-1 font-sans text-xs font-semibold leading-tight transition-opacity duration-200 hover:opacity-85 cursor-pointer ${categoryStyle.color} ${categoryStyle.iconColor}`}
                title={language === 'ko' ? `${categoryName} 번들 모아보기` : `Filter by ${categoryName}`}
              >
                {categoryName}
              </button>
            ) : (
              <span className={`rounded-full px-3 py-1 font-sans text-xs font-semibold leading-tight ${categoryStyle.color} ${categoryStyle.iconColor}`}>
                {categoryName}
              </span>
            )}
            {isPremium && (
              <span className="inline-flex items-center gap-1 rounded-full border border-editorial-border/70 bg-editorial-surfaceMid px-3 py-1 font-sans text-xs font-semibold leading-tight text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                <Lock className="h-3 w-3" />
                {language === 'ko' ? '프리미엄' : 'Premium'}
              </span>
            )}
            {progressBadge && (
              <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-sans text-xs font-semibold leading-tight ${progressBadge.className}`}>
                {progressBadge.label}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className="mt-3 font-editorial text-lg font-semibold leading-tight text-editorial-ink break-keep dark:text-editorial-darkInk md:text-xl lg:text-2xl">
            {title}
          </h3>

          {/* Description */}
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-editorial-inkMuted break-keep dark:text-editorial-darkInkMuted">
            {description}
          </p>
        </div>

        {/* Metadata & Learning Mode Chips */}
        <div className="mt-4 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            <div className="flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70" />
              <span className="font-sans">
                {language === 'ko' ? (
                  <>
                    문장 <span className="font-mono tabular-nums">{lessonsCount}</span>
                    {wordsCount > 0 && (
                      <>
                        {' · 단어 '}
                        <span className="font-mono tabular-nums">{wordsCount}</span>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <span className="font-mono tabular-nums">{lessonsCount}</span>{' '}
                    {lessonsCount === 1 ? 'sentence' : 'sentences'}
                    {wordsCount > 0 && (
                      <>
                        {' · '}
                        <span className="font-mono tabular-nums">{wordsCount}</span>{' '}
                        {wordsCount === 1 ? 'word' : 'words'}
                      </>
                    )}
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg className="h-4 w-4 text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
              <span className="font-sans font-semibold">{level.label}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70" />
              <span className="font-sans tabular-nums">{duration}</span>
            </div>
          </div>

          {/* Micro Feature Chips */}
          <div className="flex flex-wrap items-center gap-1.5 font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            <span className="inline-flex items-center gap-1 rounded-md border border-editorial-border/70 bg-editorial-surfaceLow px-2 py-0.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh">
              <Headphones className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
              <span>{language === 'ko' ? '오디오 스트림' : 'Audio Stream'}</span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-editorial-border/70 bg-editorial-surfaceLow px-2 py-0.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh">
              <PenLine className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
              <span>{language === 'ko' ? '문장 연습' : 'Sentence Practice'}</span>
            </span>
            {wordsCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-editorial-border/70 bg-editorial-surfaceLow px-2 py-0.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh">
                <BookOpen className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
                <span>{language === 'ko' ? '단어 학습' : 'Vocabulary'}</span>
              </span>
            )}
          </div>
        </div>

        {isLoggedIn && (
          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              <div className="flex items-center gap-1.5">
                <span className="font-sans">{progressLabel}</span>
                {typeof progress?.earned_stars === 'number' &&
                  typeof progress?.max_stars === 'number' &&
                  progress.max_stars > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-mono text-[11px] font-semibold text-editorial-secondaryInk tabular-nums dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                      <Star className="h-3 w-3 fill-current" />
                      <span>
                        {progress.earned_stars}/{progress.max_stars}
                      </span>
                    </span>
                  )}
              </div>
              <span className="font-mono tabular-nums font-semibold text-editorial-ink dark:text-editorial-darkInk">{progressPercent}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progress?.is_completed
                    ? 'bg-editorial-success'
                    : 'bg-editorial-primary dark:bg-editorial-darkPrimary'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Buttons */}
      <div className="flex w-full shrink-0 flex-col gap-2.5 self-center md:w-auto md:justify-center">
        <Link
          href={`/bundles/${bundle.id}/learn`}
          className="inline-flex items-center justify-center gap-2 rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors duration-200 hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90 whitespace-nowrap"
        >
          <span>{primaryButtonLabel}</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href={`/bundles/${bundle.id}`}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-editorial-border bg-editorial-surface px-6 py-2.5 font-sans text-sm font-semibold text-editorial-ink transition-colors duration-200 hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary whitespace-nowrap"
        >
          <BookOpen className="h-4 w-4 text-editorial-inkMuted dark:text-editorial-darkInkMuted" />
          <span>{secondaryButtonLabel}</span>
        </Link>
      </div>
    </div>
  );
}

function getProgressPercent(progress?: BundleProgressSnapshot | null) {
  const ratio = Number(progress?.progress_ratio || 0);
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(100, Math.max(0, Math.round(ratio * 100)));
}

function getProgressBadge(
  progress: BundleProgressSnapshot | null | undefined,
  progressPercent: number,
  language: Language,
) {
  if (progress?.is_completed) {
    return {
      label: language === 'ko' ? '전체 완료' : 'Fully completed',
      className: 'bg-editorial-success/15 text-editorial-success dark:bg-editorial-success/25 dark:text-emerald-200',
    };
  }

  if (progress?.is_started || progressPercent > 0) {
    return {
      label: language === 'ko' ? '진행 중' : 'In Progress',
      className: 'bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk',
    };
  }

  return {
    label: language === 'ko' ? '시작 전' : 'Not Started',
    className: 'border border-editorial-border bg-editorial-surfaceLow text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted',
  };
}
