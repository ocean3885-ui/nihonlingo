import Link from 'next/link';
import { Check, ChevronRight, Star } from 'lucide-react';
import { getBundleStarProgress } from '@/lib/practice/progress';
import { PRACTICE_REGISTRY, type PracticeBundleItem } from '@/lib/practice/registry';
import type { BundleProgressSummary } from '@/lib/supabase/services/bundle-progress';

const sentenceModeLabels: Record<string, string> = {
  quiz: '문장 퀴즈',
  scramble: '단어 배열',
  wordfill: '빈칸 채우기',
};

export default function BundleAchievementSummary({
  bundleId, items, progress, language, isLoggedIn,
}: {
  bundleId: string;
  items: PracticeBundleItem[];
  progress: BundleProgressSummary;
  language: 'ko' | 'en';
  isLoggedIn: boolean;
}) {
  const ko = language === 'ko';
  const stars = getBundleStarProgress(items, progress.itemInteractions, language);
  const completion = progress.completion;
  const words = completion?.wordProgress;
  const percent = stars.max > 0 ? Math.round(stars.earned / stars.max * 100) : 0;
  const badges = completion?.isCompleted
    ? [ko ? '전체 완료' : 'Bundle complete']
    : [
      completion?.sentenceCompleted ? (ko ? '문장 완료' : 'Sentences complete') : null,
      completion?.wordCompleted ? (ko ? '단어 완료' : 'Words complete') : null,
    ].filter(Boolean);

  return (
    <section
      aria-label={ko ? '성취도 요약' : 'Achievement summary'}
      className="min-w-0 rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-editorial text-base font-semibold text-editorial-ink dark:text-editorial-darkInk">
          {ko ? '나의 성취도' : 'My achievements'}
        </h2>
        {badges.map(badge => (
          <span
            key={badge}
            className="inline-flex items-center gap-1 rounded-full bg-editorial-success/15 px-2.5 py-0.5 font-sans text-xs font-semibold text-editorial-success dark:bg-editorial-success/25 dark:text-emerald-200"
          >
            <Check aria-hidden="true" className="h-3 w-3 shrink-0" />{badge}
          </span>
        ))}
      </div>
      {isLoggedIn ? (
        <div className="mt-3.5 space-y-2.5">
          {stars.max > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-sans text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                  <Star aria-hidden="true" className="h-3.5 w-3.5 shrink-0 fill-editorial-primary text-editorial-primary dark:fill-editorial-darkPrimary dark:text-editorial-darkPrimary" />
                  {ko ? '마스터리 스타' : 'Mastery stars'}
                </span>
                <span className="font-mono font-semibold tabular-nums text-editorial-primary dark:text-editorial-darkPrimary">
                  {stars.earned} / {stars.max} · {percent}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={ko ? '마스터리 스타 달성률' : 'Mastery star progress'}
                aria-valuemin={0}
                aria-valuemax={stars.max}
                aria-valuenow={stars.earned}
                className="mt-2 h-2 overflow-hidden rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    percent >= 100
                      ? 'bg-editorial-success'
                      : 'bg-editorial-primary dark:bg-editorial-darkPrimary'
                  }`}
                  style={{ width: `${Math.min(100, percent)}%` }}
                />
              </div>
              <ul
                aria-label={ko ? '문장 연습별 획득 스타' : 'Stars by sentence practice'}
                className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 font-sans text-xs leading-5 text-editorial-inkMuted dark:text-editorial-darkInkMuted"
              >
                {stars.modes.filter(mode => mode.max > 0).map(mode => (
                  <li key={mode.mode} className="inline-flex max-w-full flex-wrap items-center gap-x-1">
                    <span>{ko ? sentenceModeLabels[mode.mode] || PRACTICE_REGISTRY[mode.mode].label : PRACTICE_REGISTRY[mode.mode].label}</span>
                    <span
                      className={`whitespace-nowrap font-mono font-semibold tabular-nums ${
                        mode.earned >= mode.max
                          ? 'text-editorial-success dark:text-emerald-200'
                          : 'text-editorial-ink dark:text-editorial-darkInk'
                      }`}
                    >
                      {mode.earned}/{mode.max}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {words && words.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              <span>{ko ? '단어 완료' : 'Words completed'}</span>
              <span className="font-semibold text-editorial-ink dark:text-editorial-darkInk tabular-nums">
                <span className="font-mono">{words.completed} / {words.total}</span>{ko ? '개' : ''}
              </span>
            </div>
          )}
          {stars.max === 0 && !words?.total && (
            <p className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {ko ? '아직 표시할 성취도가 없어요.' : 'No achievements to show yet.'}
            </p>
          )}
        </div>
      ) : (
        <p className="mt-2 font-sans text-xs leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          {ko ? '로그인하면 학습 성취도를 기록할 수 있어요.' : 'Log in to track your achievements.'}
        </p>
      )}
      <Link
        href={`/bundles/${bundleId}`}
        className="mt-3 inline-flex min-h-8 max-w-full items-center gap-1 font-sans text-xs font-semibold text-editorial-primary hover:underline dark:text-editorial-darkPrimary"
      >
        {ko ? '성취도 자세히 보기' : 'View achievement details'}<ChevronRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      </Link>
    </section>
  );
}
