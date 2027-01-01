'use client';

import { useState } from 'react';
import { BookOpen, CheckCircle2 } from 'lucide-react';
import { ExcellenthalfAsset } from '@/components/assets/CharacterBadges';

type DisplayLanguage = 'ko' | 'en';

const previewCopy = {
  ko: {
    title: '레슨 미리보기',
    description: '짧은 인터랙티브 레슨을 체험해 보세요. 회원가입 없이 바로 확인할 수 있어요.',
    prompt: '빈칸 채우기',
    translation: '카페에서 커피를 주문합니다.',
    options: [
      { id: 'book', word: '本', meaning: '책', isCorrect: false },
      { id: 'coffee', word: 'コーヒー', meaning: '커피', isCorrect: true },
      { id: 'station', word: '駅', meaning: '역', isCorrect: false },
    ],
    correctTitle: '正解！',
    correctDesc: '자연스러운 문장이 완성됐어요.',
    hintTitle: '다시 골라보세요',
    hintDesc: '카페에서 주문하는 음료를 선택해 보세요.',
  },
  en: {
    title: 'Experience a Lesson',
    description: 'Try a short interactive lesson right now—no sign-up required.',
    prompt: 'Fill in the blank',
    translation: 'Ordering coffee at a cafe.',
    options: [
      { id: 'book', word: '本', meaning: 'book', isCorrect: false },
      { id: 'coffee', word: 'コーヒー', meaning: 'coffee', isCorrect: true },
      { id: 'station', word: '駅', meaning: 'station', isCorrect: false },
    ],
    correctTitle: '正解！',
    correctDesc: 'Great job! Natural cafe Japanese.',
    hintTitle: 'Try again',
    hintDesc: 'Choose the drink you would order at a cafe.',
  },
};

export function AnonymousLessonPreview({ language = 'ko' }: { language?: DisplayLanguage }) {
  const t = previewCopy[language];
  const [selectedId, setSelectedId] = useState<string>('coffee');
  const activeOption = t.options.find((option) => option.id === selectedId) ?? t.options[1];

  return (
    <section className="grid gap-5 rounded-lg border border-editorial-border bg-editorial-surfaceLow/80 p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow md:grid-cols-[0.8fr_1.3fr_0.55fr] md:p-6">
      <div className="flex flex-col justify-center">
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
          <BookOpen className="h-5 w-5" />
        </div>
        <h2 className="font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk break-keep">
          {t.title}
        </h2>
        <p className="mt-2 font-sans text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {t.description}
        </p>
      </div>

      <div className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
        <p className="mb-3 font-sans text-xs font-semibold text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          {t.prompt}
        </p>
        <p className="font-editorial font-jp text-xl sm:text-2xl leading-[1.6] text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.52em] [&_rt]:font-medium">
          カフェで{' '}
          <span
            className={`inline-block rounded px-2.5 py-0.5 font-semibold ${
              activeOption.isCorrect
                ? 'bg-editorial-secondaryBg text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk'
                : 'bg-editorial-surfaceMid text-editorial-inkMuted dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted'
            }`}
          >
            {activeOption.word}
          </span>{' '}
          を
          <ruby>
            注文<rt>ちゅうもん</rt>
          </ruby>
          します。
        </p>
        <p className="mt-2 font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          {t.translation}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {t.options.map((option) => {
            const isActive = option.id === selectedId;
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setSelectedId(option.id)}
                className={`rounded-lg border px-3 py-2.5 text-center transition active:scale-95 ${
                  isActive
                    ? 'border-editorial-primary bg-editorial-primary text-white dark:border-editorial-darkPrimary dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk'
                    : 'border-editorial-border bg-editorial-surfaceLow text-editorial-ink hover:border-editorial-primary/50 dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInk dark:hover:border-editorial-darkPrimary/50'
                }`}
              >
                <span className="block font-jp text-sm font-semibold">{option.word}</span>
                <span
                  className={`block font-sans text-xs mt-0.5 ${
                    isActive
                      ? 'text-white/85 dark:text-editorial-darkPrimaryInk/80'
                      : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                  }`}
                >
                  {option.meaning}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-h-36 flex-col items-center justify-center rounded-lg border border-editorial-border bg-editorial-surface p-4 text-center dark:border-editorial-darkBorder dark:bg-editorial-darkSurface">
        <ExcellenthalfAsset size={128} className="mb-2 !h-[84px] !w-[84px] lg:!h-[104px] lg:!w-[104px]" />
        <strong
          className={`inline-flex items-center gap-1 font-editorial text-base font-semibold ${
            activeOption.isCorrect
              ? 'text-editorial-success dark:text-emerald-200'
              : 'text-editorial-ink dark:text-editorial-darkInk'
          }`}
        >
          {activeOption.isCorrect && <CheckCircle2 className="h-4 w-4" />}
          {activeOption.isCorrect ? t.correctTitle : t.hintTitle}
        </strong>
        <span className="mt-1 font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {activeOption.isCorrect ? t.correctDesc : t.hintDesc}
        </span>
      </div>
    </section>
  );
}
