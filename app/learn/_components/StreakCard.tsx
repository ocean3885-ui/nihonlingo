import { Check, Flame } from 'lucide-react';
import type { LearningStreakSummary } from '@/lib/supabase/services/learning-daily-activity';

type DisplayLanguage = 'ko' | 'en';

const copy = {
  ko: {
    dayStreak: (count: number) => `${count}일 연속 학습`,
    freshStart: '오늘부터 학습을 시작해 연속 학습을 만들어봐요.',
    activeToday: '좋아요! 이 흐름을 계속 이어가요.',
    waitingToday: '오늘 학습하면 연속 기록을 이어갈 수 있어요.',
    completed: '학습 완료',
    notCompleted: '미학습',
  },
  en: {
    dayStreak: (count: number) => `${count} Day Streak`,
    freshStart: 'Start today and build your study streak.',
    activeToday: "Great job! Let's keep it going.",
    waitingToday: "Today's lesson is waiting for you.",
    completed: 'completed',
    notCompleted: 'not completed',
  },
};

const previewStreakSummary: LearningStreakSummary = {
  currentStreak: 7,
  activeToday: true,
  activeDates: [],
  weekDates: [
    { date: '2026-05-30', active: true },
    { date: '2026-05-31', active: true },
    { date: '2026-06-01', active: true },
    { date: '2026-06-02', active: true },
    { date: '2026-06-03', active: true },
    { date: '2026-06-04', active: true },
    { date: '2026-06-05', active: true },
  ],
};

export function StreakCard({
  summary = previewStreakSummary,
  language = 'ko',
}: {
  summary?: LearningStreakSummary;
  language?: DisplayLanguage;
}) {
  const t = copy[language];
  const sourceWeekDates = summary.weekDates.length > 0 ? summary.weekDates : previewStreakSummary.weekDates;
  const isFreshStart = summary.currentStreak === 0 && !summary.activeToday;
  const todayIndex = summary.activeToday
    ? (summary.currentStreak > 0 ? Math.min(summary.currentStreak - 1, 6) : 0)
    : (summary.currentStreak > 0 ? Math.min(summary.currentStreak, 6) : 0);
  const weekDates = buildStreakTimelineDates({
    todayDateString: sourceWeekDates[sourceWeekDates.length - 1]?.date,
    todayIndex,
    activeDates: summary.activeDates,
    sourceWeekDates,
  });
  const message = isFreshStart
    ? t.freshStart
    : summary.activeToday
      ? t.activeToday
      : t.waitingToday;

  return (
    <div className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
      <h3 className="flex items-center gap-2 font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk">
        <Flame className="h-5 w-5 text-editorial-primary dark:text-editorial-darkPrimary" />
        <span>{t.dayStreak(summary.currentStreak)}</span>
      </h3>
      <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-1.5 text-center font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">
        {weekDates.map((day, index) => {
          const isToday = index === todayIndex;
          const markerClass = day.active
            ? 'bg-editorial-primary text-white dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
            : isToday
              ? 'border-2 border-editorial-primary bg-editorial-surface dark:border-editorial-darkPrimary dark:bg-editorial-darkSurface'
              : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh';

          return (
            <div key={day.date} className="space-y-2">
              <span>{formatWeekday(day.date, language)}</span>
              <span
                className={`mx-auto flex h-7 w-7 max-w-full items-center justify-center rounded-full ${markerClass}`}
                aria-label={`${formatDisplayDate(day.date, language)} ${day.active ? t.completed : t.notCompleted}`}
              >
                {day.active && <Check className="h-4 w-4" />}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-3.5 text-center font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted">{message}</p>
    </div>
  );
}

function formatWeekday(dateString: string, language: DisplayLanguage) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(language === 'ko' ? 'ko-KR' : 'en', {
    weekday: 'short',
    timeZone: 'UTC',
  }).format(date);
}

function formatDisplayDate(dateString: string, language: DisplayLanguage) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateString;

  return new Intl.DateTimeFormat(language === 'ko' ? 'ko-KR' : 'en', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function buildStreakTimelineDates({
  todayDateString,
  todayIndex,
  activeDates,
  sourceWeekDates,
}: {
  todayDateString: string | undefined;
  todayIndex: number;
  activeDates: string[];
  sourceWeekDates: LearningStreakSummary['weekDates'];
}) {
  const today = todayDateString || formatDateString(new Date());
  const activeDateSet = new Set([
    ...activeDates,
    ...sourceWeekDates.filter((day) => day.active).map((day) => day.date),
  ]);
  const startDate = addDays(today, -todayIndex);

  return Array.from({ length: 7 }, (_, index) => ({
    date: addDays(startDate, index),
    active: activeDateSet.has(addDays(startDate, index)),
  }));
}

function addDays(dateString: string, days: number) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return dateString;

  date.setUTCDate(date.getUTCDate() + days);
  return formatDateString(date);
}

function formatDateString(date: Date) {
  return date.toISOString().slice(0, 10);
}
