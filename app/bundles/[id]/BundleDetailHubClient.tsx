'use client';

import { PracticeModeIcon } from '@/components/practice/PracticeModeIcon';
import { getBundleListeningState } from '@/lib/practice/bundle-listening';
import { calculateBundleCompletion } from '@/lib/practice/bundle-completion';
import { buildDirectPracticeHref } from '@/lib/practice/direct-href';
import { getBundleStarProgress, getTotalPlayCount, type BundleWordProgress } from '@/lib/practice/progress';
import { PRACTICE_REGISTRY, PRACTICE_MODES, isBundlePracticeMode } from '@/lib/practice/registry';
import { getNextIncompletePracticeMode } from './practice-session';

import { useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Headphones,
  Info,
  Lock,
  PenLine,
  RotateCcw,
  Sparkles,
  Star,
} from 'lucide-react';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import { estimateBundleMinutes, getBundleDescription, getBundleTitle, getCategoryHref } from '../bundle-utils';
import type { BundleProgressSummary } from '@/lib/supabase/services/bundle-progress';
import type { BundleAccessResult } from '@/lib/bundle-access';
import type { LinkedBlogPostSummary } from '@/lib/supabase/services/blog';
import type { RecommendedNextBundle } from '@/lib/supabase/services/bundles';

interface BundleDetailHubClientProps {
  fromLearn?: boolean;
  bundle: any;
  items: any[];
  language: 'ko' | 'en';
  progress: BundleProgressSummary;
  isLoggedIn: boolean;
  access: BundleAccessResult;
  wordProgress?: BundleWordProgress;
  reviewSummary?: {
    availableSentences: number;
    availableWords: number;
    availableTotal: number;
    nextReviewAt: string | null;
  };
  linkedBlogPost?: LinkedBlogPostSummary | null;
  nextRecommendedBundle?: RecommendedNextBundle | null;
}

const copy = {
  ko: {
    backToList: '목록으로',
    backToLearn: '학습 홈',
    sentenceCount: '문장 수',
    wordCount: '학습 단어',
    estimate: '예상 시간',
    jlpt: 'JLPT',
    progressTitle: '실전 마스터 달성률',
    progressSubtitle: '퀴즈를 풀고 마스터리 스타를 모아 완성해 보세요',
    progressInfoLabel: '진행률 반영 기준 보기',
    progressInfo: '문장 연습의 스타를 모두 모으면 문장 완료, 모든 학습 단어를 한 번 이상 맞히면 단어 완료예요. 제공되는 학습을 모두 마치면 전체 완료가 됩니다. 단어 완료는 이 번들에서 직접 맞힌 기록으로 계산해요.',
    starProgress: (earned: number, max: number) => `마스터리 스타 ${earned} / ${max}`,
    saveBundle: '번들 저장',
    unsaveBundle: '번들 저장 해제',
    loginRequired: '번들을 저장하려면 로그인이 필요합니다.',
    saveFailed: '번들 저장 상태를 변경하지 못했습니다.',
    completed: (done: number, total: number) => `학습 완료 ${done} / ${total} 문장`,
    listeningStream: '청취 진도',
    listeningNotStarted: '아직 청취 기록이 없습니다',
    listenStart: '듣기 시작',
    listenAgain: '다시 듣기',
    primaryStartListening: '듣기로 시작하기',
    primaryContinueQuiz: '퀴즈 풀기',
    primaryContinueModes: {
      quiz: '퀴즈 풀기',
      scramble: '단어 배열',
      wordfill: '빈칸 채우기',
    } as Record<string, string>,
    primaryReviewQuiz: '복습 퀴즈 풀기',
    primaryWords: '단어 연습하기',
    reviewWords: '단어 복습하기',
    secondaryQuiz: '바로 퀴즈 풀기',
    secondaryModes: {
      quiz: '바로 퀴즈 풀기',
      scramble: '단어 배열 바로 풀기',
      wordfill: '빈칸 채우기 바로 풀기',
    } as Record<string, string>,
    secondaryListen: (step: number) => `이어서 듣기 (${step}번 문장)`,
    bundleCompletedBadge: '전체 완료!',
    guestNotice: '로그인하면 나의 학습 진도와 마스터리 스타가 안전하게 저장됩니다.',
    loginAction: '로그인하기',
    notStarted: '시작 전',
    inProgress: '진행 중',
    totalPlays: '누적 청취',
    lastStudied: '최근 학습',
    noRecord: '-',
    premium: '프리미엄',
    subscribe: '구독하고 학습하기',
    loginToAccess: '로그인하고 학습하기',
    premiumNotice: '구독 회원 전용 번들입니다.',
    viewItems: '전체 문장 목록 보기',
    practiceModes: '실전 연습 모드',
    practiceModesInfo: '문장 퀴즈를 맞히면 마스터리 스타가 채워져요. 스타를 모두 모아 100% 마스터에 도전해보세요!',
    sentencePractice: '문장 연습',
    wordPractice: '단어 연습',
    grammarGuideBadge: '문장·문법 상세 해설',
    grammarGuideCta: '블로그 해설 읽기',
    previewTitle: '수록 문장',
    previewAll: '상세 목록',
    showMoreSentences: (count: number) => `나머지 ${count}문장 더 보기`,
    collapseSentences: '접기',
    previewLocked: (count: number) => `+${count}개 문장은 멤버십 이용 시 전체 확인할 수 있어요.`,
  },
  en: {
    backToList: 'Bundles',
    backToLearn: 'Learn',
    sentenceCount: 'Sentences',
    wordCount: 'Words',
    estimate: 'Estimated',
    jlpt: 'JLPT',
    progressTitle: 'Sentence Mastery',
    progressSubtitle: 'Pass quizzes and collect stars to reach 100%',
    progressInfoLabel: 'View how mastery is measured',
    progressInfo: 'Collect all sentence stars to complete sentences. Answer each study word correctly at least once to complete words, within this bundle. Learning history from other bundles is shown separately. Finish all available learning to complete the bundle.',
    starProgress: (earned: number, max: number) => `Stars ${earned} / ${max}`,
    saveBundle: 'Save bundle',
    unsaveBundle: 'Remove saved bundle',
    loginRequired: 'Log in to save this bundle.',
    saveFailed: 'Failed to update the saved bundle.',
    completed: (done: number, total: number) => `${done} / ${total} sentences mastered`,
    listeningStream: 'Listening Stream',
    listeningNotStarted: 'No listening record yet',
    listenStart: 'Start listening',
    listenAgain: 'Listen again',
    primaryStartListening: 'Start with Listening',
    primaryContinueQuiz: 'Practice Quiz',
    primaryContinueModes: {
      quiz: 'Practice Quiz',
      scramble: 'Word Scramble',
      wordfill: 'Word Fill',
    } as Record<string, string>,
    primaryReviewQuiz: 'Review Practice',
    primaryWords: 'Practice words',
    reviewWords: 'Review words',
    secondaryQuiz: 'Practice Quiz Directly',
    secondaryModes: {
      quiz: 'Practice Quiz Directly',
      scramble: 'Practice Scramble Directly',
      wordfill: 'Practice Word Fill Directly',
    } as Record<string, string>,
    secondaryListen: (step: number) => `Continue Listening (#${step})`,
    bundleCompletedBadge: 'Fully completed!',
    guestNotice: 'Log in to track your learning progress and mastery stars.',
    loginAction: 'Log in',
    notStarted: 'Not started',
    inProgress: 'In progress',
    totalPlays: 'Total Plays',
    lastStudied: 'Last studied',
    noRecord: '-',
    premium: 'Premium',
    subscribe: 'Subscribe to learn',
    loginToAccess: 'Log in to learn',
    premiumNotice: 'Subscribers only.',
    viewItems: 'View All Items',
    practiceModes: 'Practice Modes',
    practiceModesInfo: 'Pass sentence quizzes to earn Mastery Stars. Collect all stars to complete 100% bundle mastery!',
    sentencePractice: 'Sentence Practice',
    wordPractice: 'Word Practice',
    grammarGuideBadge: 'Grammar & Sentence Guide',
    grammarGuideCta: 'Read Guide',
    previewTitle: 'Included Sentences',
    previewAll: 'Full list',
    showMoreSentences: (count: number) => `Show ${count} more sentences`,
    collapseSentences: 'Show less',
    previewLocked: (count: number) => `+${count} more sentences available with membership access.`,
  },
};

const modeLabels: Record<'ko' | 'en', Record<string, string>> = {
  ko: {
    quiz: '문장 퀴즈',
    scramble: '단어 배열',
    wordfill: '빈칸 채우기',
    flashcards: '문장 플래시카드',
    spelling: '스펠링 연습',
    word_quiz: '단어 퀴즈',
    word_flashcards: '단어 플래시카드',
  },
  en: {
    quiz: 'Sentence Quiz',
    scramble: 'Sentence Scramble',
    wordfill: 'Word Fill',
    flashcards: 'Sentence Flashcards',
    spelling: 'Spelling',
    word_quiz: 'Word Quiz',
    word_flashcards: 'Word Flashcards',
  },
};

function getModeLabel(mode: string, language: 'ko' | 'en') {
  return modeLabels[language]?.[mode] || PRACTICE_REGISTRY[mode as keyof typeof PRACTICE_REGISTRY]?.label || mode;
}

type ActionIconKind = 'listen' | 'practice' | 'review' | 'lock';

function renderActionIcon(kind: ActionIconKind) {
  switch (kind) {
    case 'listen':
      return <Headphones className="h-4 w-4 shrink-0" />;
    case 'review':
      return <RotateCcw className="h-4 w-4 shrink-0" />;
    case 'lock':
      return <Lock className="h-4 w-4 shrink-0" />;
    case 'practice':
    default:
      return <PenLine className="h-4 w-4 shrink-0" />;
  }
}

export default function BundleDetailHubClient({
  bundle,
  items,
  language,
  progress,
  isLoggedIn,
  access,
  wordProgress,
  reviewSummary,
  linkedBlogPost = null,
  nextRecommendedBundle = null,
  fromLearn = false,
}: BundleDetailHubClientProps) {
  const [showProgressInfo, setShowProgressInfo] = useState(false);
  const [showAllSentences, setShowAllSentences] = useState(false);
  const [isPinned, setIsPinned] = useState(Boolean(progress.bundleInteraction?.is_pinned));
  const [isUpdatingPinned, setIsUpdatingPinned] = useState(false);
  const t = copy[language] || copy.ko;
  const title = getBundleTitle(bundle, language);
  const description = getBundleDescription(bundle, language);
  const level = getBundleLevelDisplay(bundle.level, language);
  const categoryName =
    (language === 'en' ? bundle.bundle_category?.name_en : bundle.bundle_category?.name) ||
    bundle.bundle_category?.name ||
    bundle.bundle_category?.name_en ||
    'Nihon Start';
  const minutes = estimateBundleMinutes(items.length);
  const minuteLabel = language === 'en' ? `${minutes} min` : `약 ${minutes}분`;
  const listeningItems = items.filter((item) => item.sentence_id != null || item.sentences?.sentence);
  const listening = getBundleListeningState(listeningItems, progress.itemInteractions, progress.currentBundleItemId);
  const currentItemStep = listening.currentStep || 1;
  const totalPlayCount = getTotalPlayCount(progress.itemInteractions);
  const practiceStars = getBundleStarProgress(items, progress.itemInteractions, language);
  const starProgressPercent = practiceStars.max > 0
    ? Math.min(100, Math.round((practiceStars.earned / practiceStars.max) * 100))
    : (progress.totalItems > 0 ? progress.progressPercent : 0);
  const completion = progress.completion || calculateBundleCompletion(items, progress.itemInteractions, [], [], language);
  const isCompleted = completion.isCompleted;
  const totalWordCount = wordProgress?.total ?? completion.wordProgress.total;
  const hasStarted = completion.wordProgress.completed > 0 || practiceStars.earned > 0 || progress.completedItems > 0 || Boolean(progress.bundleInteraction?.is_started);
  const hasStudied = hasStarted || Boolean(progress.bundleInteraction?.last_studied_at);
  const lastStudiedLabel = formatProgressDate(progress.bundleInteraction?.last_studied_at, language) || t.noRecord;
  const totalPlayLabel = totalPlayCount > 0
    ? (language === 'ko' ? `${totalPlayCount}회` : `${totalPlayCount} plays`)
    : t.noRecord;
  const backHref = fromLearn ? '/learn' : bundle.bundle_category ? getCategoryHref(bundle.bundle_category, language) : '/bundles';

  const learnHref = progress.currentBundleItemId
    ? `/bundles/${bundle.id}/learn?item=${progress.currentBundleItemId}`
    : `/bundles/${bundle.id}/learn`;
  const nextPracticeMode = getNextIncompletePracticeMode(practiceStars.modes);
  const nextModeStats = practiceStars.modes.find((mode) => mode.mode === nextPracticeMode);
  const nextModeRemaining = nextModeStats ? Math.max(0, nextModeStats.max - nextModeStats.earned) : 0;
  const remainingWords = Math.max(0, completion.wordProgress.total - completion.wordProgress.completed);
  const reviewQuizHref = buildDirectPracticeHref(bundle.id, 'quiz', {
    remainingCount: 0,
    totalCount: items.length,
    isLoggedIn,
  });
  const reviewSpellingHref = buildDirectPracticeHref(bundle.id, 'spelling', {
    remainingCount: 0,
    totalCount: completion.wordProgress.total,
    isLoggedIn,
  });
  const directPracticeHref = buildDirectPracticeHref(bundle.id, nextPracticeMode, {
    remainingCount: nextModeRemaining,
    totalCount: nextModeStats?.max ?? items.length,
    isLoggedIn,
  });
  const directWordsHref = buildDirectPracticeHref(bundle.id, 'spelling', {
    remainingCount: remainingWords,
    totalCount: completion.wordProgress.total,
    isLoggedIn,
  });
  const canAccessLearning = access.canView;
  const gatedHref = access.reason === 'login_required'
    ? `/auth/login?redirectTo=${encodeURIComponent(learnHref)}`
    : `/pricing?redirectTo=${encodeURIComponent(learnHref)}`;
  const modeHref = (path: string) => (canAccessLearning ? path : gatedHref);

  let primaryActionHref = canAccessLearning ? learnHref : gatedHref;
  let primaryActionLabel = canAccessLearning
    ? t.primaryStartListening
    : access.reason === 'login_required'
    ? t.loginToAccess
    : t.subscribe;
  let primaryIcon: ActionIconKind = canAccessLearning ? 'listen' : 'lock';

  let secondaryActionHref: string | null = null;
  let secondaryActionLabel: string | null = null;
  let secondaryIcon: ActionIconKind = 'practice';

  if (canAccessLearning) {
    if (isCompleted) {
      primaryActionHref = practiceStars.max > 0 ? reviewQuizHref : reviewSpellingHref;
      primaryActionLabel = practiceStars.max > 0 ? t.primaryReviewQuiz : t.reviewWords;
      primaryIcon = 'review';
      secondaryActionHref = progress.totalItems > 0 ? learnHref : null;
      secondaryActionLabel = progress.totalItems > 0 ? (listening.hasListened ? t.listenAgain : t.listenStart) : null;
      secondaryIcon = 'listen';
    } else if (completion.wordProgress.total > 0 && (completion.sentenceCompleted || practiceStars.max === 0)) {
      primaryActionHref = directWordsHref;
      primaryActionLabel = t.primaryWords;
      primaryIcon = 'practice';
    } else if (hasStudied) {
      primaryActionHref = directPracticeHref;
      primaryActionLabel = t.primaryContinueModes[nextPracticeMode] || t.primaryContinueQuiz;
      primaryIcon = 'practice';
      secondaryActionHref = learnHref;
      secondaryActionLabel = listening.hasListened ? t.secondaryListen(currentItemStep) : t.listenStart;
      secondaryIcon = 'listen';
    } else {
      primaryActionHref = learnHref;
      primaryActionLabel = t.primaryStartListening;
      primaryIcon = 'listen';
      secondaryActionHref = directPracticeHref;
      secondaryActionLabel = t.secondaryModes[nextPracticeMode] || t.secondaryQuiz;
      secondaryIcon = 'practice';
    }
  }

  const defaultPreviewLimit = canAccessLearning ? 5 : 2;
  const previewItems =
    canAccessLearning && showAllSentences
      ? listeningItems
      : listeningItems.slice(0, defaultPreviewLimit);
  const remainingPreviewCount = Math.max(0, listeningItems.length - defaultPreviewLimit);

  const handleTogglePinned = async () => {
    if (!isLoggedIn) {
      alert(t.loginRequired);
      return;
    }

    if (isUpdatingPinned) return;

    const nextPinned = !isPinned;
    setIsPinned(nextPinned);
    setIsUpdatingPinned(true);

    try {
      const response = await fetch('/api/bundle-progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bundle_id: bundle.id,
          is_pinned: nextPinned,
        }),
      });

      if (!response.ok) throw new Error('Failed to update bundle pin');
    } catch {
      setIsPinned(!nextPinned);
      alert(t.saveFailed);
    } finally {
      setIsUpdatingPinned(false);
    }
  };

  return (
    <div className="-my-4 sm:-my-8 w-screen ml-[calc(50%-50vw)] min-h-[calc(100vh-5rem)] bg-editorial-bg dark:bg-editorial-darkBg text-editorial-ink dark:text-editorial-darkInk transition-colors duration-300">
      <div className="mx-auto max-w-[1240px] px-5 sm:px-8 lg:px-16 py-6 sm:py-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)] lg:items-start">
          {/* Left Column: Hero Card + Included Sentences Preview */}
          <div className="min-w-0 space-y-5">
            <div className="overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
              {/* Top Action Bar */}
              <div className="flex items-center justify-between px-4 sm:px-6 pb-2 pt-4">
                <Link
                  href={backHref}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 font-sans text-xs sm:text-sm font-medium text-editorial-inkMuted transition-colors hover:bg-editorial-surfaceLow hover:text-editorial-primary dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkPrimary"
                  aria-label={fromLearn ? (language === 'ko' ? '학습 홈으로 돌아가기' : 'Back to learning') : (language === 'ko' ? '뒤로가기' : 'Back')}
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span className="hidden sm:inline">{fromLearn ? t.backToLearn : t.backToList}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleTogglePinned}
                  disabled={isUpdatingPinned}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border border-editorial-border/80 bg-editorial-surfaceLow transition-colors hover:border-editorial-primary disabled:cursor-wait disabled:opacity-60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:hover:border-editorial-darkPrimary ${
                    isPinned
                      ? 'text-editorial-primary dark:text-editorial-darkPrimary'
                      : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                  }`}
                  aria-label={isPinned ? t.unsaveBundle : t.saveBundle}
                  aria-pressed={isPinned}
                  title={isPinned ? t.unsaveBundle : t.saveBundle}
                >
                  <Star className={`h-4 w-4 ${isPinned ? 'fill-current' : ''}`} />
                </button>
              </div>

              {/* Bundle Copy */}
              <section className="px-5 sm:px-7 pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-editorial-border/80 bg-editorial-surfaceLow px-3 py-0.5 font-sans text-xs font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                    {categoryName}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-editorial-secondaryBg px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                    {level.shortLabel}
                  </span>
                  {access.isPremium && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-editorial-surfaceMid px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                      <Lock className="h-3 w-3" />
                      {t.premium}
                    </span>
                  )}
                </div>

                <h1 className="mt-3 font-editorial text-2xl sm:text-3xl lg:text-[34px] font-semibold leading-tight tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep">
                  {title}
                </h1>
                <p className="mt-2.5 max-w-2xl font-sans text-sm sm:text-[15px] leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
                  {description}
                </p>
              </section>

              {/* Thumbnail */}
              <div className="px-5 sm:px-7">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md border border-editorial-border/70 bg-editorial-surfaceLow dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh">
                  <Image
                    src={bundle.thumbnail_url || '/images/bundle-fallback.webp'}
                    alt={title}
                    fill
                    priority
                    className="object-cover"
                    sizes="(max-width: 1024px) 100vw, 720px"
                  />
                </div>
              </div>

              {/* Deduplicated 4-Column Bundle Specs Bar */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 border-t border-editorial-border bg-editorial-surfaceLow/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                <Stat label={t.jlpt} value={level.label} />
                <Stat label={t.sentenceCount} value={String(listeningItems.length || items.length)} numeric />
                <Stat label={t.wordCount} value={String(totalWordCount)} numeric />
                <Stat label={t.estimate} value={minuteLabel} />
              </div>

              {/* Linked Grammar Blog Guide */}
              {linkedBlogPost && (
                <div className="border-t border-editorial-border px-5 py-4 dark:border-editorial-darkBorder sm:px-7">
                  <Link
                    href={`/blog/${linkedBlogPost.slug}?bundleId=${bundle.id}`}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-editorial-border bg-editorial-tertiaryBg/45 p-3.5 transition-colors hover:border-editorial-primary/50 dark:border-editorial-darkBorder dark:bg-editorial-darkTertiaryBg/35 dark:hover:border-editorial-darkPrimary/50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk">
                        <BookOpen className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-sans text-xs">
                          <span className="font-semibold text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
                            {t.grammarGuideBadge}
                          </span>
                          <span className="inline-flex items-center gap-1 text-editorial-inkMuted dark:text-editorial-darkInkMuted tabular-nums">
                            <Clock3 className="h-3 w-3" />
                            {language === 'ko' ? `${linkedBlogPost.readingMinutes}분 읽기` : `${linkedBlogPost.readingMinutes} min read`}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-editorial text-sm sm:text-base font-semibold text-editorial-ink transition-colors group-hover:text-editorial-primary dark:text-editorial-darkInk dark:group-hover:text-editorial-darkPrimary">
                          {linkedBlogPost.title}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-editorial-border bg-editorial-surface px-3 py-1.5 font-sans text-xs font-semibold text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
                      <span className="hidden sm:inline">{t.grammarGuideCta}</span>
                      <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </div>
              )}

              {/* Next Recommended Bundle Banner (when completed) */}
              {isCompleted && nextRecommendedBundle && (
                <div className="border-t border-editorial-border px-5 py-4 dark:border-editorial-darkBorder sm:px-7">
                  <Link
                    href={`/bundles/${nextRecommendedBundle.id}`}
                    className="group flex items-center justify-between gap-3 rounded-lg border border-editorial-border bg-editorial-secondaryBg/40 p-3.5 transition-colors hover:border-editorial-primary/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSecondaryBg/30 dark:hover:border-editorial-darkPrimary/60"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {nextRecommendedBundle.thumbnail_url ? (
                        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-md bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh">
                          <Image
                            src={nextRecommendedBundle.thumbnail_url}
                            alt={(language === 'en' ? nextRecommendedBundle.title_en : nextRecommendedBundle.title) || nextRecommendedBundle.title}
                            fill
                            className="object-cover"
                            sizes="44px"
                          />
                        </div>
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
                          <Sparkles className="h-5 w-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-sans text-xs font-semibold text-editorial-primary dark:text-editorial-darkPrimary">
                            {language === 'ko' ? '다음 추천 번들로 이어가기' : 'Continue to Next Bundle'}
                          </span>
                          {nextRecommendedBundle.level != null && (
                            <span className="rounded-full bg-editorial-surface px-2 py-0.5 font-sans text-[11px] font-semibold text-editorial-ink dark:bg-editorial-darkSurface dark:text-editorial-darkInk">
                              {getBundleLevelDisplay(nextRecommendedBundle.level, language).shortLabel}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate font-editorial text-sm sm:text-base font-semibold text-editorial-ink transition-colors group-hover:text-editorial-primary dark:text-editorial-darkInk dark:group-hover:text-editorial-darkPrimary">
                          {(language === 'en' ? nextRecommendedBundle.title_en : nextRecommendedBundle.title) || nextRecommendedBundle.title}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-editorial-surface px-3 py-1.5 font-sans text-xs font-semibold text-editorial-primary dark:bg-editorial-darkSurface dark:text-editorial-darkPrimary">
                      <span className="hidden sm:inline">{language === 'ko' ? '학습 시작' : 'Start'}</span>
                      <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </div>
              )}
            </div>

            {/* Included Sentences Preview Card */}
            {previewItems.length > 0 && (
              <section className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-editorial-border/70 dark:border-editorial-darkBorder/70">
                  <div className="flex items-center gap-2">
                    <h2 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                      {t.previewTitle}
                    </h2>
                    <span className="rounded-full bg-editorial-surfaceLow px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                      {listeningItems.length}
                    </span>
                  </div>
                  <Link
                    href={modeHref(`/bundles/${bundle.id}/items`)}
                    className="inline-flex items-center gap-1 font-sans text-xs sm:text-sm font-semibold text-editorial-primary hover:underline dark:text-editorial-darkPrimary"
                  >
                    <span>{t.previewAll}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <ul className="divide-y divide-editorial-border/60 dark:divide-editorial-darkBorder/60">
                  {previewItems.map((item, idx) => {
                    const sentenceObj = item.sentences || {};
                    const jpText = sentenceObj.sentence || '';
                    const readingText = typeof sentenceObj.reading === 'string' ? sentenceObj.reading.trim() : '';
                    const translationText =
                      language === 'en'
                        ? sentenceObj.translation_en || sentenceObj.translation || ''
                        : sentenceObj.translation || sentenceObj.translation_en || '';

                    return (
                      <li key={item.id ?? idx} className="flex items-start gap-3.5 py-3.5 first:pt-4 last:pb-1">
                        <span className="mt-0.5 inline-flex h-6 w-7 shrink-0 items-center justify-center rounded bg-editorial-surfaceLow font-mono text-xs font-semibold tabular-nums text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-jp text-base font-semibold leading-snug text-editorial-ink dark:text-editorial-darkInk break-keep">
                            {jpText}
                          </p>
                          {readingText && readingText !== jpText && (
                            <p className="mt-0.5 font-jp text-xs text-editorial-inkMuted/75 dark:text-editorial-darkInkMuted/75">
                              {readingText}
                            </p>
                          )}
                          {translationText && (
                            <p className="mt-1 font-sans text-xs sm:text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
                              {translationText}
                            </p>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {canAccessLearning && remainingPreviewCount > 0 && (
                  <button
                    type="button"
                    aria-expanded={showAllSentences}
                    onClick={() => setShowAllSentences((prev) => !prev)}
                    className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full border border-editorial-border bg-editorial-surfaceLow py-2.5 font-sans text-xs sm:text-sm font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                  >
                    <span>
                      {showAllSentences
                        ? t.collapseSentences
                        : t.showMoreSentences(remainingPreviewCount)}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${showAllSentences ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}

                {!canAccessLearning && remainingPreviewCount > 0 && (
                  <p className="mt-3 rounded-lg bg-editorial-surfaceLow px-3.5 py-2.5 text-center font-sans text-xs font-medium text-editorial-inkMuted dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                    {t.previewLocked(remainingPreviewCount)}
                  </p>
                )}
              </section>
            )}
          </div>

          {/* Right Column: Mastery Summary & Practice Modes */}
          <main className="min-w-0 space-y-5">
            <section className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                      {t.progressTitle}
                    </h2>
                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-editorial-success/15 px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-success dark:bg-editorial-success/25 dark:text-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t.bundleCompletedBadge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    {t.progressSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowProgressInfo((visible) => !visible)}
                  aria-label={t.progressInfoLabel}
                  aria-expanded={showProgressInfo}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                    showProgressInfo
                      ? 'bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary'
                      : 'text-editorial-inkMuted hover:bg-editorial-surfaceLow hover:text-editorial-primary dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkPrimary'
                  }`}
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>

              {practiceStars.max > 0 ? (
                <div className="mt-4">
                  <div className="mb-2 flex items-end justify-between gap-4">
                    <span className="inline-flex items-center gap-1.5 font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk tabular-nums">
                      <Star className="h-4 w-4 fill-editorial-primary text-editorial-primary dark:fill-editorial-darkPrimary dark:text-editorial-darkPrimary" />
                      {t.starProgress(practiceStars.earned, practiceStars.max)}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-editorial-primary dark:text-editorial-darkPrimary">
                      {starProgressPercent}%
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        starProgressPercent >= 100
                          ? 'bg-editorial-success'
                          : 'bg-editorial-primary dark:bg-editorial-darkPrimary'
                      }`}
                      style={{ width: `${starProgressPercent}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    {practiceStars.modes.filter((mode) => mode.max > 0).map((mode) => (
                      <span key={mode.mode} className="inline-flex items-center gap-1">
                        <span className="text-editorial-border dark:text-editorial-darkBorder">•</span>
                        <span>{getModeLabel(mode.mode, language)}</span>
                        <span className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">
                          {mode.earned}/{mode.max}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              ) : progress.totalItems > 0 ? (
                <div className="mt-4">
                  <div className="mb-2 flex items-end justify-between gap-4">
                    <span className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                      {t.completed(progress.completedItems, progress.totalItems)}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-editorial-primary dark:text-editorial-darkPrimary">
                      {progress.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        progress.progressPercent >= 100
                          ? 'bg-editorial-success'
                          : 'bg-editorial-primary dark:bg-editorial-darkPrimary'
                      }`}
                      style={{ width: `${Math.min(100, progress.progressPercent)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <p className="mt-3 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  {language === 'ko'
                    ? '획득 가능한 문장 별이 없습니다. 단어 연습은 단어 숙련도에 반영됩니다.'
                    : 'No sentence stars are available. Word practice builds word proficiency.'}
                </p>
              )}

              {/* Listening Stream Status */}
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-editorial-border bg-editorial-surfaceLow p-3.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
                  <Headphones className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                      {t.listeningStream}
                    </span>
                    {listening.hasListened ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-sans text-[11px] font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
                        <span className="h-1.5 w-1.5 rounded-full bg-editorial-primary dark:bg-editorial-darkPrimary" />
                        {t.inProgress}
                      </span>
                    ) : (
                      <span className="font-sans text-[11px] font-medium text-editorial-inkMuted/75 dark:text-editorial-darkInkMuted/75">
                        {t.notStarted}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                    {listening.hasListened
                      ? (language === 'ko'
                          ? `${listeningItems.length}개 중 ${currentItemStep}번째 문장 학습 중`
                          : `Sentence ${currentItemStep} of ${listeningItems.length}`)
                      : t.listeningNotStarted}
                  </p>
                </div>
              </div>

              {showProgressInfo && (
                <div className="mt-3.5 flex gap-2 rounded-lg border border-editorial-border bg-editorial-surfaceLow/80 px-3.5 py-3 font-sans text-xs sm:text-sm leading-relaxed text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
                  <p>{t.progressInfo}</p>
                </div>
              )}

              {/* Deduplicated 2-Column Personal Record Meta */}
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <ProgressMeta label={t.totalPlays} value={totalPlayLabel} />
                <ProgressMeta label={t.lastStudied} value={lastStudiedLabel} />
              </div>

              {!isLoggedIn && (
                <div className="mt-3.5 flex items-center justify-between gap-2 rounded-lg border border-editorial-border bg-editorial-surfaceLow/70 px-3.5 py-2.5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
                  <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.guestNotice}</p>
                  <Link
                    href={`/auth/login?redirectTo=${encodeURIComponent(learnHref)}`}
                    className="shrink-0 font-sans text-xs font-semibold text-editorial-primary hover:underline dark:text-editorial-darkPrimary"
                  >
                    {t.loginAction}
                  </Link>
                </div>
              )}

              {/* Bundle Review Due Banner */}
              {canAccessLearning && reviewSummary && reviewSummary.availableTotal > 0 && (
                <div className="mt-4 rounded-lg border border-editorial-primary/30 bg-editorial-secondaryBg/40 p-4 dark:border-editorial-darkPrimary/30 dark:bg-editorial-darkSecondaryBg/30">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="h-4 w-4 shrink-0 text-editorial-primary dark:text-editorial-darkPrimary" />
                      <h3 className="font-editorial text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                        {language === 'ko' ? '복습 대기 항목이 있습니다' : 'Reviews are due for this bundle'}
                      </h3>
                    </div>
                    <span className="rounded-full bg-editorial-primary px-2.5 py-0.5 font-sans text-xs font-semibold text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk">
                      {language === 'ko' ? `총 ${reviewSummary.availableTotal}개` : `${reviewSummary.availableTotal} total`}
                    </span>
                  </div>
                  <p className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                    {language === 'ko'
                      ? `문장 ${reviewSummary.availableSentences}개 · 단어 ${reviewSummary.availableWords}개가 복습 대기 중입니다.`
                      : `${reviewSummary.availableSentences} sentences and ${reviewSummary.availableWords} words are ready for review.`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {reviewSummary.availableSentences > 0 && (
                      <Link
                        href={`/learn/review/sentences?bundleId=${bundle.id}&returnTo=/bundles/${bundle.id}`}
                        className="inline-flex min-h-9 items-center justify-center rounded-full bg-editorial-primary px-4 font-sans text-xs font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
                      >
                        {language === 'ko' ? `문장 복습 (${reviewSummary.availableSentences})` : `Review Sentences (${reviewSummary.availableSentences})`}
                      </Link>
                    )}
                    {reviewSummary.availableWords > 0 && (
                      <Link
                        href={`/learn/review/words?bundleId=${bundle.id}&returnTo=/bundles/${bundle.id}`}
                        className="inline-flex min-h-9 items-center justify-center rounded-full border border-editorial-border bg-editorial-surface px-4 font-sans text-xs font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                      >
                        {language === 'ko' ? `단어 복습 (${reviewSummary.availableWords})` : `Review Words (${reviewSummary.availableWords})`}
                      </Link>
                    )}
                  </div>
                </div>
              )}

              {/* Primary Action Button */}
              <Link
                href={primaryActionHref}
                className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-editorial-primary font-sans text-sm font-semibold text-white transition-colors hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90"
              >
                {renderActionIcon(primaryIcon)}
                <span>{primaryActionLabel}</span>
              </Link>

              {/* Secondary Action Button */}
              {secondaryActionHref && (
                <Link
                  href={secondaryActionHref}
                  className="mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-full border border-editorial-border bg-editorial-surfaceLow font-sans text-sm font-semibold text-editorial-ink transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                >
                  {renderActionIcon(secondaryIcon)}
                  <span>{secondaryActionLabel}</span>
                </Link>
              )}

              {!canAccessLearning && (
                <p className="mt-2.5 rounded-lg bg-editorial-secondaryBg/60 px-3 py-2 text-center font-sans text-xs font-medium leading-5 text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg/40 dark:text-editorial-darkSecondaryInk">
                  {t.premiumNotice}
                </p>
              )}
            </section>

            {/* Practice Modes Card */}
            <section className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:p-6">
              <div className="mb-3">
                <h2 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
                  {t.practiceModes}
                </h2>
              </div>
              <div className="mb-4 flex gap-2 rounded-lg border border-editorial-border/80 bg-editorial-surfaceLow px-3 py-2.5 font-sans text-xs leading-5 text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow dark:text-editorial-darkInkMuted">
                <Star className="mt-0.5 h-4 w-4 shrink-0 fill-editorial-primary text-editorial-primary dark:fill-editorial-darkPrimary dark:text-editorial-darkPrimary" />
                <p>{t.practiceModesInfo}</p>
              </div>
              {(['sentence', 'word'] as const).map((target) => (
                <div key={target} className="mb-4 last:mb-0">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h3 className="min-w-0 truncate font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
                      {target === 'sentence' ? t.sentencePractice : t.wordPractice}
                    </h3>
                    {target === 'word' && wordProgress && wordProgress.total > 0 && (
                      isLoggedIn ? (
                        <div
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold transition-colors ${
                            wordProgress.completed >= wordProgress.total
                              ? 'bg-editorial-success/15 text-editorial-success dark:bg-editorial-success/25 dark:text-emerald-200'
                              : wordProgress.completed > 0
                              ? 'bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
                              : 'bg-editorial-surfaceLow text-editorial-inkMuted border border-editorial-border dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted dark:border-editorial-darkBorder'
                          }`}
                        >
                          {wordProgress.completed >= wordProgress.total && (
                            <CheckCircle2 className="h-3 w-3 shrink-0" />
                          )}
                          <span className="font-mono tabular-nums">
                            {wordProgress.completed}/{wordProgress.total}
                          </span>
                          <span>{language === 'ko' ? '단어 완료' : 'words'}</span>
                          <span className="font-mono text-[11px] tabular-nums opacity-85">
                            ({wordProgress.percent}%)
                          </span>
                        </div>
                      ) : (
                        <div className="inline-flex shrink-0 items-center rounded-full border border-editorial-border bg-editorial-surfaceLow px-2.5 py-0.5 font-sans text-xs font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
                          <span>
                            {language === 'ko' ? `총 ${wordProgress.total}단어` : `${wordProgress.total} words`}
                          </span>
                        </div>
                      )
                    )}
                  </div>
                  {target === 'word' && isLoggedIn && completion.knownWordsCount > 0 && (
                    <p className="mb-2 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                      {language === 'ko'
                        ? `이전에 학습한 단어 ${completion.knownWordsCount}개 포함`
                        : `Includes ${completion.knownWordsCount} previously studied words`}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2.5">
                    {PRACTICE_MODES.filter(
                      (mode) => isBundlePracticeMode(mode) && PRACTICE_REGISTRY[mode].target === target
                    ).map((mode) => (
                      <ModeLink
                        key={mode}
                        href={modeHref(`/bundles/${bundle.id}/${PRACTICE_REGISTRY[mode].path}`)}
                        icon={<PracticeModeIcon mode={mode} className="h-5 w-5" />}
                        label={getModeLabel(mode, language)}
                        tone={target === 'sentence' ? 'primary' : 'tertiary'}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}

function formatProgressDate(date: string | null | undefined, language: 'ko' | 'en') {
  if (!date) return '';

  return new Date(date).toLocaleDateString(language === 'ko' ? 'ko-KR' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function Stat({
  label,
  value,
  numeric = false,
}: {
  label: string;
  value: string;
  numeric?: boolean;
}) {
  return (
    <div className="border-r border-editorial-border/70 px-3 py-3 text-center last:border-r-0 dark:border-editorial-darkBorder/70">
      <p
        className={`truncate text-sm font-semibold text-editorial-primary dark:text-editorial-darkPrimary ${
          numeric ? 'font-mono tabular-nums' : 'font-sans'
        }`}
      >
        {value}
      </p>
      <p className="mt-0.5 truncate font-sans text-[11px] font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
        {label}
      </p>
    </div>
  );
}

function ProgressMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-editorial-border/70 bg-editorial-surfaceLow/80 px-3 py-2 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
      <p className="font-sans text-xs font-medium leading-4 text-editorial-inkMuted dark:text-editorial-darkInkMuted">
        {label}
      </p>
      <p className="mt-0.5 truncate font-sans text-sm font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">
        {value}
      </p>
    </div>
  );
}

function ModeLink({
  href,
  icon,
  label,
  tone,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  tone: 'primary' | 'tertiary';
}) {
  const iconToneClass =
    tone === 'primary'
      ? 'bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary'
      : 'bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk';

  return (
    <Link
      href={href}
      className="flex min-h-[82px] flex-col items-center justify-center gap-2 rounded-lg border border-editorial-border bg-editorial-surfaceLow/60 px-2 text-center transition-colors hover:border-editorial-primary/60 hover:bg-editorial-surface dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh/60 dark:hover:border-editorial-darkPrimary/60 dark:hover:bg-editorial-darkSurfaceHigh"
    >
      <span className={`flex h-9 w-9 items-center justify-center rounded-full ${iconToneClass}`}>
        {icon}
      </span>
      <span className="font-sans text-xs font-semibold leading-tight text-editorial-ink dark:text-editorial-darkInk">
        {label}
      </span>
    </Link>
  );
}
