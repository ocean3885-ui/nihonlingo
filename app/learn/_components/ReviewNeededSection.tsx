import Link from 'next/link';
import { ArrowRight, BookOpenCheck, Layers, Search } from 'lucide-react';
import type { ReviewNeededSummary } from '@/lib/supabase/services/learning-review';

type DisplayLanguage = 'ko' | 'en';

const copy = {
  ko: {
    title: '복습이 필요해요',
    description: '숙련도가 낮은 항목부터 오늘 복습할 것만 추천해요.',
    sentences: '문장',
    sentenceDescription: '학습한 문장 구조와 표현을 다시 떠올려요.',
    words: '단어',
    wordDescription: '다시 확인이 필요한 단어를 짧게 강화해요.',
    startReview: '시작하기',
    availableTotal: (count: number) => `전체 복습 후보 ${count}개`,
    emptyTitle: '지금은 복습할 항목이 없어요',
    emptyDescription: '새 번들을 학습하면 복습 항목이 여기에 쌓입니다.',
    browseBundles: '새 번들 둘러보기',
  },
  en: {
    title: 'Review Needed',
    description: 'Start with the lowest-proficiency items recommended for today.',
    sentences: 'Sentences',
    sentenceDescription: 'Review sentence patterns and expressions from your bundles.',
    words: 'Words',
    wordDescription: 'Strengthen vocabulary that needs another pass.',
    startReview: 'Start',
    availableTotal: (count: number) => `${count} available to review`,
    emptyTitle: 'Nothing to review right now',
    emptyDescription: 'Study a new bundle and review items will appear here.',
    browseBundles: 'Browse Bundles',
  },
};

export function ReviewNeededSection({
  summary,
  language,
  compact = false,
}: {
  summary: ReviewNeededSummary;
  language: DisplayLanguage;
  compact?: boolean;
}) {
  const t = copy[language];
  const hasReviewItems = summary.total > 0;

  if (compact) {
    return (
      <aside className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.title}</h3>
            <p className="mt-1.5 font-sans text-xs leading-5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.description}</p>
          </div>
        </div>

        {hasReviewItems ? (
          <>
            <div className="mt-4 divide-y divide-editorial-border/60 dark:divide-editorial-darkBorder/60">
              <CompactReviewMetric
                icon={BookOpenCheck}
                label={t.sentences}
                description={t.sentenceDescription}
                value={summary.availableSentences}
                reviewHref="/learn/review/sentences"
                reviewLabel={t.startReview}
                tone="primary"
              />
              <CompactReviewMetric
                icon={Layers}
                label={t.words}
                description={t.wordDescription}
                value={summary.availableWords}
                reviewHref="/learn/review/words"
                reviewLabel={t.startReview}
                tone="tertiary"
              />
            </div>
            <p className="mt-3.5 font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted tabular-nums">
              {t.availableTotal(summary.availableTotal)}
            </p>
          </>
        ) : (
          <div className="mt-4 flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
              <Search className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h4 className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.emptyTitle}</h4>
              <p className="mt-1 font-sans text-xs leading-5 text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.emptyDescription}</p>
              <Link
                href="/bundles"
                className="mt-3.5 inline-flex rounded-full bg-editorial-primary px-4 py-1.5 font-sans text-xs font-semibold text-white transition hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
              >
                {t.browseBundles}
              </Link>
            </div>
          </div>
        )}
      </aside>
    );
  }

  return (
    <section>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.title}</h2>
          <p className="mt-1 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.description}</p>
        </div>
      </div>

      <div className="mt-4">
        {hasReviewItems ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <ReviewCountCard
              icon={BookOpenCheck}
              label={t.sentences}
              description={t.sentenceDescription}
              value={summary.availableSentences}
              reviewHref="/learn/review/sentences"
              reviewLabel={t.startReview}
              tone="primary"
            />
            <ReviewCountCard
              icon={Layers}
              label={t.words}
              description={t.wordDescription}
              value={summary.availableWords}
              reviewHref="/learn/review/words"
              reviewLabel={t.startReview}
              tone="tertiary"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-5 rounded-lg border border-editorial-border bg-editorial-surface p-6 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
                <Search className="h-6 w-6" />
              </span>
              <div>
                <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.emptyTitle}</h3>
                <p className="mt-1 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.emptyDescription}</p>
              </div>
            </div>
            <Link
              href="/bundles"
              className="inline-flex items-center justify-center rounded-full bg-editorial-primary px-6 py-2.5 font-sans text-sm font-semibold text-white transition hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
            >
              {t.browseBundles}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

function ReviewCountCard({
  icon: Icon,
  label,
  description,
  value,
  reviewHref,
  reviewLabel,
  tone,
}: {
  icon: typeof BookOpenCheck;
  label: string;
  description: string;
  value: number;
  reviewHref: string;
  reviewLabel: string;
  tone: 'primary' | 'tertiary';
}) {
  const toneClass = tone === 'primary'
    ? 'bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary'
    : 'bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk';

  return (
    <Link
      href={reviewHref}
      className="group rounded-lg border border-editorial-border bg-editorial-surface p-5 transition hover:border-editorial-primary/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:hover:border-editorial-darkPrimary/60"
    >
      <div className="flex items-start justify-between gap-4">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-5 w-5" />
        </span>
        <div className="text-right">
          <p className="font-mono text-3xl font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{value}</p>
        </div>
      </div>
      <div className="mt-4">
        <h3 className="font-editorial text-base font-semibold text-editorial-ink dark:text-editorial-darkInk">{label}</h3>
        <p className="mt-1.5 min-h-[40px] font-sans text-xs sm:text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted">{description}</p>
      </div>
      <ReviewAction label={reviewLabel} />
    </Link>
  );
}

function CompactReviewMetric({
  icon: Icon,
  label,
  description,
  value,
  reviewHref,
  reviewLabel,
  tone,
}: {
  icon: typeof BookOpenCheck;
  label: string;
  description: string;
  value: number;
  reviewHref: string;
  reviewLabel: string;
  tone: 'primary' | 'tertiary';
}) {
  const toneClass = tone === 'primary'
    ? 'bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary'
    : 'bg-editorial-tertiaryBg text-editorial-tertiaryInk dark:bg-editorial-darkTertiaryBg dark:text-editorial-darkTertiaryInk';

  return (
    <Link href={reviewHref} className="group grid grid-cols-[1fr_auto] items-center gap-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex min-w-0 items-start gap-3">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${toneClass}`}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <p className="font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">{label}</p>
            <p className="font-mono text-base font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{value}</p>
          </div>
          <p className="mt-0.5 font-sans text-xs leading-5 text-editorial-inkMuted/85 dark:text-editorial-darkInkMuted/85">{description}</p>
        </div>
      </div>
      <span
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-editorial-border text-editorial-inkMuted transition group-hover:border-editorial-primary group-hover:bg-editorial-secondaryBg group-hover:text-editorial-primary dark:border-editorial-darkBorder dark:text-editorial-darkInkMuted dark:group-hover:border-editorial-darkPrimary dark:group-hover:bg-editorial-darkSecondaryBg dark:group-hover:text-editorial-darkPrimary justify-self-end"
        aria-label={reviewLabel}
      >
        <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}

function ReviewAction({ label }: { label: string }) {
  return (
    <span className="mt-4 inline-flex items-center gap-2 font-sans text-xs sm:text-sm font-semibold text-editorial-primary transition group-hover:text-editorial-primaryHover dark:text-editorial-darkPrimary">
      <span>{label}</span>
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-editorial-secondaryBg transition dark:bg-editorial-darkSecondaryBg">
        <ArrowRight className="h-3.5 w-3.5" />
      </span>
    </span>
  );
}
