import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  Flame,
  Play,
  RotateCcw,
  Target,
} from 'lucide-react';
import { StudyfullAsset } from '@/components/assets/CharacterBadges';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import type { ActiveLearningBundle, LearningProficiencySummary, LearningProgressSummary, RecentStudiedBundle } from '@/lib/supabase/services/bundle-progress';
import type { LearningStreakSummary } from '@/lib/supabase/services/learning-daily-activity';
import type { LearningGoalSummary } from '@/lib/supabase/services/learning-goal-preferences';
import type { ReviewNeededSummary } from '@/lib/supabase/services/learning-review';
import { getBundleTitle, getCategoryName } from '../../bundles/bundle-utils';
import { BundleLearningMetrics, getHomeLearningActionLabel } from './BundleLearningMetrics';
import { ActiveBundlesSection } from './ActiveBundlesSection';
import { GoalCard } from './ProgressCards';
import { ReviewNeededSection } from './ReviewNeededSection';
import { SectionHeader } from './SectionHeader';
import { StreakCard } from './StreakCard';

type DisplayLanguage = 'ko' | 'en';

const continueLearningCopy = {
  ko: {
    sectionTitle: '이어서 학습하기',
    fallbackCategory: '학습 번들',
    fallbackTitle: '제목 없는 번들',
    currentItem: (current: number, total: number) => `${current} / ${total} 항목`,
    completedItems: (completed: number, total: number) => `${completed} / ${total} 완료`,
    fallbackPreview: '이어서 학습을 시작해보세요.',
    continueLesson: '학습 계속하기',
    bundleDetails: '번들 상세',
    practiceHint: '다양한 연습 모드는 번들 상세에서 선택할 수 있어요.',
    emptyTitle: '학습할 번들을 선택해보세요',
    emptyDescription: '학습 번들을 선택하면 진행 상황이 여기에 표시됩니다.',
    browseBundles: '번들 둘러보기',
    today: '오늘',
    yesterday: '어제',
    daysAgo: (days: number) => `${days}일 전`,
  },
  en: {
    sectionTitle: 'Continue Learning',
    fallbackCategory: 'Learning Bundle',
    fallbackTitle: 'Untitled Bundle',
    currentItem: (current: number, total: number) => `Item ${current} of ${total}`,
    completedItems: (completed: number, total: number) => `${completed} of ${total} completed`,
    fallbackPreview: 'Pick up where you left off.',
    continueLesson: 'Continue Lesson',
    bundleDetails: 'Bundle details',
    practiceHint: 'Choose from available practice modes on the bundle details page.',
    emptyTitle: 'Choose a bundle to learn',
    emptyDescription: 'Choose a lesson bundle and your progress will appear here.',
    browseBundles: 'Browse Bundles',
    today: 'Today',
    yesterday: 'Yesterday',
    daysAgo: (days: number) => `${days} days ago`,
  },
};

const welcomeDescription = {
  ko: '계속해봐요! 짧은 학습이 큰 성장으로 이어져요.',
  en: 'Keep going! Small lessons, big progress.',
};

const encouragementCopy = {
  ko: {
    title: '잘하고 있어요!',
    description: '꾸준함이 실력을 만듭니다.',
  },
  en: {
    title: "You're doing amazing!",
    description: 'Consistency is the key to fluency.',
  },
};

const loggedInSectionCopy = {
  ko: {
    todaySummary: '오늘 학습 요약',
    exploreBundles: '새로운 번들 탐색하기',
    progressTitle: '학습 현황',
    learnedSentences: '학습한 문장',
    learnedWords: '학습한 단어',
    completedBundles: '전체 완료 번들',
    practiceAccuracy: '연습 정답률',
    viewDetailedProgress: '자세한 학습 현황 보기',
    viewAllBundles: '전체 번들 보기',
  },
  en: {
    todaySummary: "Today's Summary",
    exploreBundles: 'Explore More Bundles',
    progressTitle: 'Your Progress',
    learnedSentences: 'Sentences studied',
    learnedWords: 'Words studied',
    completedBundles: 'Fully completed bundles',
    practiceAccuracy: 'Practice Accuracy',
    viewDetailedProgress: 'View detailed progress',
    viewAllBundles: 'View all bundles',
  },
};

export function LoggedInLearnPage({
  name,
  recentBundle,
  activeBundles,
  reviewNeededSummary,
  recommendedBundles,
  streakSummary,
  goalSummary,
  progressSummary,
  proficiencySummary,
  language,
}: {
  name: string;
  recentBundle: RecentStudiedBundle | null;
  activeBundles: ActiveLearningBundle[];
  reviewNeededSummary: ReviewNeededSummary;
  recommendedBundles: any[];
  streakSummary: LearningStreakSummary;
  goalSummary: LearningGoalSummary;
  progressSummary: LearningProgressSummary;
  proficiencySummary: LearningProficiencySummary;
  language: DisplayLanguage;
}) {
  const displayedProgressSummary = {
    ...progressSummary,
    activeBundles: activeBundles.length,
  };

  return (
    <div className="-my-4 sm:-my-8 w-screen ml-[calc(50%-50vw)] min-h-[calc(100vh-5rem)] bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk transition-colors duration-300">
      <div className="mx-auto grid min-w-0 max-w-[1240px] grid-cols-1 gap-6 px-5 sm:px-8 lg:px-16 py-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6 sm:space-y-7">
          <WelcomeSection
            name={name}
            language={language}
            streakSummary={streakSummary}
            goalSummary={goalSummary}
            reviewNeededSummary={reviewNeededSummary}
          />
          <MobileTodaySummary
            streakSummary={streakSummary}
            goalSummary={goalSummary}
            reviewNeededSummary={reviewNeededSummary}
            language={language}
          />
          <ContinueLearningSection recentBundle={recentBundle} language={language} />
          <ActiveBundlesSection
            bundles={activeBundles}
            featuredBundleId={recentBundle?.bundle.id}
            language={language}
          />
          {recommendedBundles.length > 0 && <ExploreBundlesSection bundles={recommendedBundles} language={language} />}
        </div>

        <LearnSidebar
          streakSummary={streakSummary}
          goalSummary={goalSummary}
          reviewNeededSummary={reviewNeededSummary}
          progressSummary={displayedProgressSummary}
          proficiencySummary={proficiencySummary}
          language={language}
        />
      </div>
    </div>
  );
}

function MobileTodaySummary({
  streakSummary,
  goalSummary,
  reviewNeededSummary,
  language,
}: {
  streakSummary: LearningStreakSummary;
  goalSummary: LearningGoalSummary;
  reviewNeededSummary: ReviewNeededSummary;
  language: DisplayLanguage;
}) {
  const t = loggedInSectionCopy[language];

  return (
    <section className="lg:hidden">
      <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.todaySummary}</h2>
      <div className="mt-3.5 space-y-3.5">
        <StreakCard summary={streakSummary} language={language} />
        <GoalCard summary={goalSummary} language={language} editable />
        <ReviewNeededSection summary={reviewNeededSummary} language={language} compact />
      </div>
    </section>
  );
}

function WelcomeSection({
  name,
  language,
  streakSummary,
  goalSummary,
  reviewNeededSummary,
}: {
  name: string;
  language: DisplayLanguage;
  streakSummary?: LearningStreakSummary;
  goalSummary?: LearningGoalSummary;
  reviewNeededSummary?: ReviewNeededSummary;
}) {
  const ko = language === 'ko';

  return (
    <section>
      <h1 className="break-words font-editorial font-jp text-2xl sm:text-3xl lg:text-[34px] font-semibold leading-tight text-editorial-ink dark:text-editorial-darkInk">
        こんにちは、{name}さん！
      </h1>
      <p className="mt-2 font-sans text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
        {welcomeDescription[language]}
      </p>
      {streakSummary && goalSummary && reviewNeededSummary && (
        <div className="mt-3 hidden flex-wrap gap-2.5 sm:flex">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surfaceLow px-3 py-1 font-sans text-xs font-medium text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
            <Flame className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
            <span className="font-mono font-semibold tabular-nums">{streakSummary.currentStreak}</span>
            <span>{ko ? '일 연속' : 'day streak'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surfaceLow px-3 py-1 font-sans text-xs font-medium text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
            <Target className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
            <span className="font-mono font-semibold tabular-nums">
              {goalSummary.todayCount}/{goalSummary.dailyGoalCount}
            </span>
            <span>{ko ? '문제' : 'answers'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surfaceLow px-3 py-1 font-sans text-xs font-medium text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
            <RotateCcw className="h-3.5 w-3.5 text-editorial-primary dark:text-editorial-darkPrimary" />
            <span>{ko ? '복습' : 'Review'}</span>
            <span className="font-mono font-semibold tabular-nums">{reviewNeededSummary.availableTotal}</span>
            {ko && <span>개</span>}
          </span>
        </div>
      )}
    </section>
  );
}

export function ContinueLearningSection({ recentBundle, language }: { recentBundle: RecentStudiedBundle | null; language: DisplayLanguage }) {
  const t = continueLearningCopy[language];

  if (!recentBundle) {
    return <ContinueLearningEmptyState language={language} />;
  }

  const { bundle, currentItem, interaction, learning } = recentBundle;
  const categoryName = language === 'ko'
    ? bundle.bundle_category?.name || bundle.bundle_category?.name_en || bundle.bundle_type?.name || t.fallbackCategory
    : bundle.bundle_category?.name_en || bundle.bundle_category?.name || bundle.bundle_type?.name || t.fallbackCategory;
  const title = language === 'ko'
    ? bundle.title || bundle.title_en || t.fallbackTitle
    : bundle.title_en || bundle.title || t.fallbackTitle;
  const imageSrc = bundle.thumbnail_url || '/images/bundle-fallback.webp';
  const level = getBundleLevelDisplay(bundle.level, language);
  const currentLabel = learning.sentenceCount > 0
    ? learning.hasListened
      ? (language === 'ko' ? `청취 위치 ${learning.currentStep}/${learning.sentenceCount}` : `Listening position ${learning.currentStep}/${learning.sentenceCount}`)
      : (language === 'ko' ? '아직 청취 기록이 없습니다' : 'No listening history yet')
    : (language === 'ko' ? '단어 연습 번들' : 'Word practice bundle');
  const sentencePreview =
    currentItem?.sentence?.sentence ||
    (language === 'ko' ? bundle.description || bundle.description_en : bundle.description_en || bundle.description) ||
    t.fallbackPreview;
  const lastStudiedLabel = formatRelativeStudyDate(interaction.last_studied_at, language);
  const learnHref = learning.action === 'details' ? `/bundles/${bundle.id}?from=learn` : learning.href;

  return (
    <section>
      <SectionHeader
        title={t.sectionTitle}
        titleClassName="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk"
      />
      <div className="mt-3.5 grid grid-cols-1 gap-4 rounded-lg border border-editorial-border bg-editorial-surface p-4 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)] lg:items-center lg:gap-6">
        <Link href={`/bundles/${bundle.id}?from=learn`} className="relative block aspect-video overflow-hidden rounded-md bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
          <Image
            src={imageSrc}
            alt={title}
            fill
            priority
            className="object-cover"
            sizes="(max-width: 1024px) 100vw, (max-width: 1280px) 42vw, 520px"
          />
        </Link>
        <div className="flex min-w-0 flex-col justify-center px-1 pb-1 pt-0.5 lg:p-0 lg:pr-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-editorial-border/70 bg-editorial-surfaceLow px-2.5 py-0.5 font-sans text-xs font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
              {categoryName}
            </span>
            <span
              className="rounded-full bg-editorial-secondaryBg px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk"
              title={level.label}
            >
              {level.shortLabel}
            </span>
            {lastStudiedLabel && (
              <span className="font-sans text-xs font-medium text-editorial-inkMuted/75 dark:text-editorial-darkInkMuted/75">
                · {lastStudiedLabel}
              </span>
            )}
          </div>
          <h2 className="mt-2.5 break-words font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">
            <Link href={`/bundles/${bundle.id}?from=learn`} className="hover:text-editorial-primary dark:hover:text-editorial-darkPrimary transition-colors">
              {title}
            </Link>
          </h2>
          <p className="mt-1.5 font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">{currentLabel}</p>
          <p className="mt-1.5 line-clamp-2 font-sans text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted">{sentencePreview}</p>
          <BundleLearningMetrics learning={learning} language={language} />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5 lg:justify-start">
            <Link
              href={learnHref}
              className="inline-flex items-center gap-2 rounded-full bg-editorial-primary px-5 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover active:scale-95 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>{getHomeLearningActionLabel(learning.action, language)}</span>
            </Link>
            {learning.action !== 'details' && (
              <Link
                href={`/bundles/${bundle.id}?from=learn`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-5 py-2.5 font-sans text-sm font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
              >
                {t.bundleDetails}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
          {learning.modes.length > 0 && <p className="mt-2.5 font-sans text-xs text-editorial-inkMuted/80 dark:text-editorial-darkInkMuted/80">{t.practiceHint}</p>}
        </div>
      </div>
    </section>
  );
}

function ContinueLearningEmptyState({ language }: { language: DisplayLanguage }) {
  const t = continueLearningCopy[language];

  return (
    <section>
      <SectionHeader
        title={t.sectionTitle}
        titleClassName="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk"
      />
      <div className="mt-3.5 flex flex-col gap-5 rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-6 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
            <Compass className="h-6 w-6" />
          </span>
          <div>
            <h2 className="font-editorial text-xl font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.emptyTitle}</h2>
            <p className="mt-1 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.emptyDescription}</p>
          </div>
        </div>
        <Link
          href="/bundles"
          className="inline-flex items-center justify-center rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
        >
          {t.browseBundles}
        </Link>
      </div>
    </section>
  );
}

export function ExploreBundlesSection({ bundles, language }: { bundles: any[]; language: DisplayLanguage }) {
  const t = loggedInSectionCopy[language];

  return (
    <section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.exploreBundles}</h2>
        <Link
          href="/bundles"
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs sm:text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
        >
          {t.viewAllBundles}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {bundles.map((bundle) => {
          const title = getBundleTitle(bundle, language);
          const imageSrc = bundle.thumbnail_url || '/images/bundle-fallback.webp';
          const categoryName = getCategoryName(bundle, language);
          const level = getBundleLevelDisplay(bundle.level, language);
          const itemCount = bundle.sentence_count || 0;
          const wordCount = bundle.study_words_count || 0;
          const itemLabel = language === 'ko' ? `문장 ${itemCount}개 · 단어 ${wordCount}개` : `${itemCount} sentences · ${wordCount} words`;

          return (
            <Link
              key={bundle.id}
              href={`/bundles/${bundle.id}?from=learn`}
              className="group flex flex-col justify-between overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface transition-colors hover:border-editorial-primary/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:hover:border-editorial-darkPrimary/60"
            >
              <div className="p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full border border-editorial-border/70 bg-editorial-surfaceLow px-2 py-0.5 font-sans text-[11px] font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                    {categoryName}
                  </span>
                  <span className="rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-sans text-[11px] font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                    {level.shortLabel}
                  </span>
                </div>
                <h3 className="mt-2 line-clamp-2 min-h-11 font-editorial text-base sm:text-lg font-semibold leading-snug text-editorial-ink transition-colors group-hover:text-editorial-primary dark:text-editorial-darkInk dark:group-hover:text-editorial-darkPrimary">
                  {title}
                </h3>
              </div>
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
                <Image src={imageSrc} alt={title || ''} fill className="object-cover transition duration-300 group-hover:scale-105" sizes="(max-width: 1280px) 50vw, 260px" />
              </div>
              <div className="flex items-center justify-between border-t border-editorial-border/70 px-4 py-2.5 font-sans text-xs text-editorial-inkMuted dark:border-editorial-darkBorder/70 dark:text-editorial-darkInkMuted">
                <span className="font-medium">{level.label}</span>
                <span className="font-semibold text-editorial-ink dark:text-editorial-darkInk tabular-nums">{itemLabel}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function LearnSidebar({
  streakSummary,
  goalSummary,
  reviewNeededSummary,
  progressSummary,
  proficiencySummary,
  language,
}: {
  streakSummary: LearningStreakSummary;
  goalSummary: LearningGoalSummary;
  reviewNeededSummary: ReviewNeededSummary;
  progressSummary: LearningProgressSummary;
  proficiencySummary: LearningProficiencySummary;
  language: DisplayLanguage;
}) {
  return (
    <aside className="space-y-4 lg:self-start">
      <div className="hidden space-y-4 lg:block">
        <StreakCard summary={streakSummary} language={language} />
        <GoalCard summary={goalSummary} language={language} editable />
        <ReviewNeededSection summary={reviewNeededSummary} language={language} compact />
      </div>
      <ProgressSummaryCard summary={progressSummary} proficiencySummary={proficiencySummary} language={language} />
      <EncouragementCard language={language} />
    </aside>
  );
}

function ProgressSummaryCard({ summary, proficiencySummary, language }: { summary: LearningProgressSummary; proficiencySummary: LearningProficiencySummary; language: DisplayLanguage }) {
  const t = loggedInSectionCopy[language];
  const rows = [
    [t.learnedSentences, formatCount(proficiencySummary.sentences.total)],
    [t.learnedWords, formatCount(proficiencySummary.words.total)],
    [t.completedBundles, formatCount(summary.completedBundles)],
    [t.practiceAccuracy, `${summary.practiceAccuracyPercent}%`],
  ];

  return (
    <div className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <div className="mb-3">
        <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.progressTitle}</h3>
      </div>
      <div className="divide-y divide-editorial-border/60 dark:divide-editorial-darkBorder/60">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between py-2.5 text-sm">
            <span className="font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {label}
            </span>
            <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{value}</strong>
          </div>
        ))}
      </div>
      <Link
        href="/learn/progress"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-editorial-border bg-editorial-surfaceLow px-4 py-2.5 font-sans text-xs sm:text-sm font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
      >
        {t.viewDetailedProgress}
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function formatCount(value: number) {
  return new Intl.NumberFormat('en').format(value);
}

function EncouragementCard({ language }: { language: DisplayLanguage }) {
  const t = encouragementCopy[language];

  return (
    <div className="overflow-hidden rounded-lg border border-editorial-border bg-editorial-surfaceLow p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 pb-1">
          <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.title}</h3>
          <p className="mt-2 font-sans text-sm leading-6 text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.description}</p>
        </div>
        <StudyfullAsset
          size={136}
          className="!-mb-2 !-mr-2 !h-[96px] !w-[96px]"
          priority
        />
      </div>
    </div>
  );
}

function formatRelativeStudyDate(value: string | null | undefined, language: DisplayLanguage) {
  if (!value) return null;
  const t = continueLearningCopy[language];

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
