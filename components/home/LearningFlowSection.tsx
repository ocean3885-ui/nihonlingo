import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { CharacterAsset } from '@/components/assets';
import type { CharacterAssetName } from '@/lib/assets/character-assets';

interface LearningFlowSectionProps {
  lang?: 'ko' | 'en';
}

const translations: Record<
  'ko' | 'en',
  {
    title: string;
    subtitle: string;
    learnLink: string;
    bundlesLink: string;
    steps: Array<{
      num: string;
      asset: CharacterAssetName;
      title: string;
      description: string;
    }>;
  }
> = {
  ko: {
    title: '매일 5분, 3단계 일본어 학습 루틴',
    subtitle: '듣고, 조립하고, 잊기 전에 다시 꺼내는 흐름으로 자연스럽게 익힙니다.',
    learnLink: '학습 대시보드',
    bundlesLink: '전체 번들',
    steps: [
      {
        num: '01',
        asset: 'nikoStudy',
        title: '듣고 구조 파악',
        description:
          '원어민 음성(0.9x/1.0x)과 후리가나·로마자로 문장의 호흡과 어순을 먼저 익힙니다.',
      },
      {
        num: '02',
        asset: 'nikoWriting',
        title: '직접 조립하고 풀기',
        description:
          '퀴즈, 어절 배열, 문맥 빈칸, 가나 철자 연습으로 눈이 아닌 손과 입으로 체화합니다.',
      },
      {
        num: '03',
        asset: 'nikoStreak',
        title: '잊기 전 스마트 복습',
        description:
          '숙련도가 낮은 문장과 단어만 자동으로 모아 짧은 복습 루틴을 이어갑니다.',
      },
    ],
  },
  en: {
    title: 'A 3-step daily Japanese routine',
    subtitle: 'Listen, practice actively, and review before you forget—all in five minutes a day.',
    learnLink: 'Dashboard',
    bundlesLink: 'All bundles',
    steps: [
      {
        num: '01',
        asset: 'nikoStudy',
        title: 'Listen & grasp structure',
        description:
          'Start with native audio (0.9x/1.0x), furigana, and romaji to feel how each sentence flows.',
      },
      {
        num: '02',
        asset: 'nikoWriting',
        title: 'Build & practice actively',
        description:
          'Lock in expressions through quizzes, chunk ordering, fill-in-the-blank, and kana spelling.',
      },
      {
        num: '03',
        asset: 'nikoStreak',
        title: 'Review before forgetting',
        description:
          'Automatically bring back lower-proficiency sentences and words for focused daily review.',
      },
    ],
  },
};

export default function LearningFlowSection({ lang = 'ko' }: LearningFlowSectionProps) {
  const t = translations[lang];

  return (
    <section
      id="flow"
      className="bg-editorial-bg dark:bg-editorial-darkBg border-b border-editorial-border dark:border-editorial-darkBorder transition-colors duration-300"
    >
      <div className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 py-10 sm:py-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div className="flex flex-col gap-1">
            <h2 className="font-editorial text-2xl sm:text-[28px] sm:leading-[38px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep">
              {t.title}
            </h2>
            <p className="text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
              {t.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0 text-sm font-semibold">
            <Link
              href="/learn"
              className="inline-flex items-center gap-1 text-editorial-primary dark:text-editorial-darkPrimary hover:underline"
            >
              <span>{t.learnLink}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/bundles"
              className="inline-flex items-center gap-1 text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-primary dark:hover:text-editorial-darkPrimary transition-colors"
            >
              <span>{t.bundlesLink}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {t.steps.map((step) => (
            <div
              key={step.num}
              className="rounded-lg border border-editorial-border bg-editorial-surface p-5 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <CharacterAsset
                  name={step.asset}
                  alt=""
                  size={72}
                  unoptimized
                  className="!h-16 !w-16 sm:!h-[72px] sm:!w-[72px] rounded-2xl bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh/80 border border-editorial-border/60 dark:border-editorial-darkBorder/70 p-1.5"
                />
                <span className="font-mono text-xs font-semibold text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70 tabular-nums">
                  {step.num}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-editorial text-base sm:text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk break-keep">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
