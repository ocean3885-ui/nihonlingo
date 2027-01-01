'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useMemo, useState, useTransition } from 'react';
import { Star } from 'lucide-react';
import type { LearningGoalSummary } from '@/lib/supabase/services/learning-goal-preferences';

type DisplayLanguage = 'ko' | 'en';

const goalCopy = {
  ko: {
    title: '오늘의 목표',
    edit: '수정',
    save: '저장',
    cancel: '취소',
    unit: '문제',
    goalMet: '오늘 목표를 달성했어요!',
    empty: '오늘 첫 학습을 시작해봐요.',
    keepGoing: '계속 좋아요!',
    inputLabel: '하루 목표 문제 수',
    error: '목표를 저장하지 못했습니다.',
  },
  en: {
    title: "Today's Goal",
    edit: 'Edit',
    save: 'Save',
    cancel: 'Cancel',
    unit: 'answers',
    goalMet: 'Goal complete for today!',
    empty: 'Answer your first question today.',
    keepGoing: 'Keep going!',
    inputLabel: 'Daily goal answers',
    error: 'Could not save goal.',
  },
};

const previewGoalSummary: LearningGoalSummary = {
  todayCount: 16,
  dailyGoalCount: 50,
  progressPercent: 32,
  goalMet: false,
};

const previewCopy = {
  ko: {
    learnedTitle: '최근 학습한 단어',
    review: '복습하기',
    progressTitle: '학습 추이',
    progressRows: [
      ['획득한 별', '42'],
      ['완료한 문장', '128'],
      ['정답률', '86%'],
    ],
    words: [
      ['注文する', '주문하다'],
      ['おいしい', '맛있는'],
      ['メニュー', '메뉴'],
      ['お会計', '계산서'],
      ['ありがとう', '고마워요'],
    ],
  },
  en: {
    learnedTitle: 'Recently Learned',
    review: 'Review',
    progressTitle: 'Progress',
    progressRows: [
      ['Earned Stars', '42'],
      ['Sentences Completed', '128'],
      ['Practice Accuracy', '86%'],
    ],
    words: [
      ['注文する', 'to order'],
      ['おいしい', 'delicious'],
      ['メニュー', 'the menu'],
      ['お会計', 'the bill'],
      ['ありがとう', 'thank you'],
    ],
  },
};

export function GoalCard({
  summary = previewGoalSummary,
  language = 'ko',
  editable = false,
}: {
  summary?: LearningGoalSummary;
  language?: DisplayLanguage;
  editable?: boolean;
}) {
  const router = useRouter();
  const t = goalCopy[language];
  const [currentSummary, setCurrentSummary] = useState(summary);
  const [isEditing, setIsEditing] = useState(false);
  const [goalInput, setGoalInput] = useState(String(summary.dailyGoalCount));
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const displayPercent = Math.max(0, currentSummary.progressPercent);
  const displayPercentText = Math.min(999, displayPercent);
  const progressPercent = Math.min(100, displayPercent);
  const progressDegrees = useMemo(() => `${progressPercent * 3.6}deg`, [progressPercent]);
  const helperText = currentSummary.goalMet
    ? t.goalMet
    : currentSummary.todayCount <= 0
      ? t.empty
      : t.keepGoing;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextGoal = Number(goalInput);
    if (!Number.isFinite(nextGoal) || nextGoal < 1 || nextGoal > 100) {
      setError(t.error);
      return;
    }

    startTransition(() => {
      void (async () => {
        const response = await fetch('/api/learning-goal', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ daily_goal_count: nextGoal }),
        });

        if (!response.ok) {
          setError(t.error);
          return;
        }

        const nextSummary = (await response.json()) as LearningGoalSummary;
        setCurrentSummary(nextSummary);
        setGoalInput(String(nextSummary.dailyGoalCount));
        setIsEditing(false);
        router.refresh();
      })();
    });
  }

  const ringColor = currentSummary.goalMet ? '#166534' : '#A6331B';

  return (
    <div className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
          {t.title}
        </h3>
        {editable && !isEditing && (
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="rounded-full px-2.5 py-1 font-sans text-xs font-semibold text-editorial-inkMuted transition-colors hover:bg-editorial-surfaceLow hover:text-editorial-primary dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkPrimary"
          >
            {t.edit}
          </button>
        )}
      </div>
      <div className="flex items-center gap-5">
        <div
          className="relative flex h-[88px] w-[88px] shrink-0 items-center justify-center rounded-full bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh"
          aria-label={`${displayPercentText}%`}
          role="progressbar"
          aria-valuenow={displayPercentText}
          aria-valuemin={0}
          aria-valuemax={999}
        >
          <div
            className="absolute inset-0 rounded-full"
            style={{ background: `conic-gradient(${ringColor} ${progressDegrees}, transparent 0deg)` }}
          />
          <div className="absolute inset-[8px] rounded-full bg-editorial-surface dark:bg-editorial-darkSurface" />
          <span className="relative font-mono text-xl font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">
            {displayPercentText}%
          </span>
        </div>
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <form onSubmit={handleSubmit} className="space-y-2.5">
              <label className="block font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {t.inputLabel}
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={goalInput}
                onChange={(event) => setGoalInput(event.target.value)}
                className="h-9 w-full rounded-lg border border-editorial-border bg-editorial-surfaceLow px-3 font-mono text-sm font-semibold text-editorial-ink outline-none transition focus:border-editorial-primary focus:ring-2 focus:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:focus:border-editorial-darkPrimary"
              />
              {error && <p className="font-sans text-xs text-red-600 dark:text-red-400">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-editorial-primary px-4 py-1.5 font-sans text-xs font-semibold text-white transition hover:bg-editorial-primaryHover disabled:opacity-60 dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk"
                >
                  {t.save}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setIsEditing(false);
                    setGoalInput(String(currentSummary.dailyGoalCount));
                    setError(null);
                  }}
                  className="rounded-full border border-editorial-border px-4 py-1.5 font-sans text-xs font-semibold text-editorial-inkMuted transition hover:border-editorial-primary hover:text-editorial-primary disabled:opacity-60 dark:border-editorial-darkBorder dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
                >
                  {t.cancel}
                </button>
              </div>
            </form>
          ) : (
            <>
              <p className="font-mono text-2xl font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">
                {currentSummary.todayCount} / {currentSummary.dailyGoalCount}
              </p>
              <p className="font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">{t.unit}</p>
              <p className="mt-2 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{helperText}</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function MiniListCard({ language = 'ko' }: { language?: DisplayLanguage }) {
  const t = previewCopy[language];

  return (
    <div className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <h3 className="mb-3 font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">{t.learnedTitle}</h3>
      <div className="divide-y divide-editorial-border/60 dark:divide-editorial-darkBorder/60">
        {t.words.map(([word, meaning]) => (
          <div key={word} className="flex items-center justify-between py-2 text-sm">
            <strong className="font-jp font-semibold text-editorial-ink dark:text-editorial-darkInk">{word}</strong>
            <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{meaning}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-4 w-full rounded-full border border-editorial-border bg-editorial-surfaceLow py-2 font-sans text-xs font-semibold text-editorial-ink transition hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary"
      >
        {t.review}
      </button>
    </div>
  );
}

export function ProgressChartCard({ language = 'ko' }: { language?: DisplayLanguage }) {
  const t = previewCopy[language];

  return (
    <div className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <div className="mb-3">
        <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
          {t.progressTitle}
        </h3>
      </div>
      <div className="divide-y divide-editorial-border/60 dark:divide-editorial-darkBorder/60">
        {t.progressRows.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between py-2.5 text-sm">
            <span className="inline-flex items-center gap-2 font-sans text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {label === t.progressRows[0][0] && (
                <Star className="h-3.5 w-3.5 fill-editorial-primary text-editorial-primary dark:fill-editorial-darkPrimary dark:text-editorial-darkPrimary" />
              )}
              {label}
            </span>
            <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{value}</strong>
          </div>
        ))}
      </div>
      <div className="mt-4 rounded-lg bg-editorial-surfaceLow px-3 py-2 font-sans text-xs font-medium text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
        {language === 'ko'
          ? '가입 후 학습 기록이 쌓이면 이 수치들이 자동으로 업데이트됩니다.'
          : 'These numbers update automatically as you learn after signing up.'}
      </div>
    </div>
  );
}
