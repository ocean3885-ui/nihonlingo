'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AudioLines, CheckCircle2, Play } from 'lucide-react';
import { CharacterAsset } from '@/components/assets';

interface HeroSectionProps {
  userCount: number;
  bundleCount?: number;
  categoryCount?: number;
  lang?: 'ko' | 'en';
}

type HeroChunk = {
  id: string;
  label: React.ReactNode;
};

const translations = {
  ko: {
    badge: '진짜 입이 열리는 실전 일본어',
    titleLine1: '우리의 일상이',
    titleLine2: '일본어가 됩니다',
    titleSub: '毎日の暮らしが、日本語になる',
    description:
      '짧은 일상 대화와 따뜻한 스토리 속에서 직접 문장을 조립하고 소리 내어 보세요. 눈으로 외우는 대신, 손끝과 입으로 익히는 참여형 일본어 학습 앱입니다.',
    primaryCta: '학습 시작하기',
    secondaryCta: '번들 둘러보기',
    widgetBadge: '오늘의 실전 문장 · N5',
    furiganaOn: '후리가나 ON',
    furiganaOff: '후리가나 OFF',
    romajiOn: '로마자 ON',
    romajiOff: '로마자 OFF',
    translation: '커피 한 잔 부탁드립니다.',
    prompt: '직접 어절을 눌러 문장을 완성해 보세요:',
    promptComplete: '완성! 자연스러운 주문 표현이에요.',
    nudgeAlmost: '거의 다 됐어요! 남은 어절을 눌러 완성해 보세요.',
    nudgeStart: '위 어절 버튼을 눌러 문장을 조립해 보세요.',
    reset: '다시하기',
    episodeTitle: '도쿄 시부야 카페 에피소드',
    episodeMeta: '원어민 음성 + 어절 조합 12문장 수록',
  },
  en: {
    badge: 'Real Japanese You Actually Speak',
    titleLine1: 'Turn everyday life',
    titleLine2: 'into natural Japanese',
    titleSub: '毎日の暮らしが、日本語になる',
    description:
      'Build and speak real sentences inside short daily conversations and warm stories. Learn Japanese actively with your hands and voice instead of passive memorization.',
    primaryCta: 'Start Learning',
    secondaryCta: 'Browse Bundles',
    widgetBadge: "Today's Sentence · N5",
    furiganaOn: 'Furigana ON',
    furiganaOff: 'Furigana OFF',
    romajiOn: 'Romaji ON',
    romajiOff: 'Romaji OFF',
    translation: 'One coffee, please.',
    prompt: 'Tap each chunk to build the sentence:',
    promptComplete: 'Complete! Natural cafe Japanese.',
    nudgeAlmost: 'Almost there! Tap the remaining chunk to finish.',
    nudgeStart: 'Tap the chunk buttons above to build the sentence.',
    reset: 'Reset',
    episodeTitle: 'Tokyo Shibuya Cafe Episode',
    episodeMeta: 'Native audio + 12 chunk-builder sentences',
  },
};

const heroChunks: HeroChunk[] = [
  { id: 'coffee', label: 'コーヒーを' },
  {
    id: 'one',
    label: (
      <>
        <ruby>
          一<rt>ひと</rt>
        </ruby>
        つ
      </>
    ),
  },
  {
    id: 'please',
    label: (
      <>
        お
        <ruby>
          願<rt>ねが</rt>
        </ruby>
        いします
      </>
    ),
  },
];

export default function HeroSection({
  userCount: _userCount,
  bundleCount = 0,
  categoryCount = 0,
  lang = 'ko',
}: HeroSectionProps) {
  const t = translations[lang];
  const [showFurigana, setShowFurigana] = useState(true);
  const [showRomaji, setShowRomaji] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(['coffee', 'one']);

  const allSelected = selectedIds.length === heroChunks.length;

  const toggleChunk = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const highlights =
    lang === 'ko'
      ? [
          { title: 'JLPT 6단계', detail: '입문 · N5 ~ N1 단계별 구성' },
          {
            title: '테마별 번들',
            detail: `${categoryCount > 0 ? `${categoryCount}개 카테고리` : '실생활 주제'}${bundleCount > 0 ? ` · ${bundleCount}개 공개 번들` : ''}`,
          },
          { title: '4가지 참여형 연습', detail: '퀴즈 · 어순 · 빈칸 · 철자' },
          { title: '읽기·청취 지원', detail: '후리가나 · 로마자 · 원어민 음성' },
        ]
      : [
          { title: '6 JLPT Levels', detail: 'Beginner · N5 through N1' },
          {
            title: 'Themed Bundles',
            detail: `${categoryCount > 0 ? `${categoryCount} categories` : 'Everyday topics'}${bundleCount > 0 ? ` · ${bundleCount} published` : ''}`,
          },
          { title: '4 Practice Modes', detail: 'Quiz · Scramble · Fill · Spelling' },
          { title: 'Reading & Audio', detail: 'Furigana · Romaji · Native voice' },
        ];

  return (
    <section className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 pt-8 pb-10 sm:pt-10 sm:pb-12 lg:pt-12 lg:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
        {/* Left: Editorial Copy */}
        <div className="lg:col-span-6 flex flex-col gap-4 sm:gap-5">
          <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk text-xs font-medium">
            <AudioLines className="w-4 h-4 shrink-0" />
            <span>{t.badge}</span>
          </div>

          <div className="flex flex-col gap-3">
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[52px] lg:leading-[64px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep text-balance">
              {t.titleLine1}
              <br />
              {t.titleLine2}
            </h1>
            <p className="font-jp text-lg sm:text-xl font-bold text-editorial-primary dark:text-editorial-darkPrimary">
              {t.titleSub}
            </p>
          </div>

          <p className="text-base sm:text-[17px] leading-7 text-editorial-inkMuted dark:text-editorial-darkInkMuted max-w-[540px] break-keep">
            {t.description}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <Link
              href="/learn"
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-editorial-primary hover:bg-editorial-primaryHover dark:bg-editorial-darkPrimary dark:text-editorial-darkPrimaryInk dark:hover:opacity-90 text-white text-sm font-semibold border-b-2 border-editorial-secondaryInk/30 transition-all active:scale-95"
            >
              <span>{t.primaryCta}</span>
              <Play className="w-4 h-4 fill-current" />
            </Link>
            <Link
              href="/bundles"
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-full bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary dark:hover:border-editorial-darkPrimary text-sm font-semibold transition-all active:scale-95"
            >
              <span>{t.secondaryCta}</span>
            </Link>
          </div>
        </div>

        {/* Right: Tactile Interactive Hero Widget */}
        <div className="lg:col-span-6 p-5 sm:p-6 rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder flex flex-col gap-4 sm:gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="px-3 py-1 rounded-full bg-editorial-tertiaryBg dark:bg-editorial-darkTertiaryBg text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk font-sans text-xs font-semibold">
              {t.widgetBadge}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={showFurigana}
                onClick={() => setShowFurigana((prev) => !prev)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  showFurigana
                    ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
                    : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-ink dark:hover:text-editorial-darkInk'
                }`}
              >
                {showFurigana ? t.furiganaOn : t.furiganaOff}
              </button>
              <button
                type="button"
                aria-pressed={showRomaji}
                onClick={() => setShowRomaji((prev) => !prev)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                  showRomaji
                    ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
                    : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted hover:text-editorial-ink dark:hover:text-editorial-darkInk'
                }`}
              >
                {showRomaji ? t.romajiOn : t.romajiOff}
              </button>
            </div>
          </div>

          <div
            className={`p-4 sm:p-5 rounded-lg bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh flex flex-col gap-2 ${
              showFurigana ? '' : '[&_rt]:opacity-0'
            }`}
          >
            <p className="font-editorial font-jp text-2xl sm:text-[32px] leading-[1.6] tracking-wide text-editorial-ink dark:text-editorial-darkInk [&_rt]:text-[0.52em] [&_rt]:font-medium [&_rt]:transition-opacity">
              コーヒーを
              <ruby>
                一<rt>ひと</rt>
              </ruby>
              つお
              <ruby>
                願<rt>ねが</rt>
              </ruby>
              いします。
            </p>
            {showRomaji && (
              <p className="font-mono text-xs sm:text-[13px] font-medium text-editorial-primary dark:text-editorial-darkPrimary">
                Kōhī o hitotsu onegaishimasu.
              </p>
            )}
            <p className="text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted">
              {t.translation}
            </p>
          </div>

          {/* Mini Interactive Word Chunk Quiz */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
                {t.prompt}
              </span>
              {allSelected && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="text-xs font-medium text-editorial-primary dark:text-editorial-darkPrimary hover:underline"
                >
                  {t.reset}
                </button>
              )}
            </div>

            <div
              className={`flex flex-wrap gap-2 ${showFurigana ? '' : '[&_rt]:opacity-0'}`}
            >
              {heroChunks.map((chunk) => {
                const isSelected = selectedIds.includes(chunk.id);
                return (
                  <button
                    key={chunk.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleChunk(chunk.id)}
                    className={`px-3.5 py-2 rounded font-jp text-sm sm:text-[15px] font-semibold border-b-2 transition-all active:scale-95 [&_rt]:text-[0.6em] [&_rt]:font-medium ${
                      isSelected
                        ? 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk border-editorial-primary/40 dark:border-editorial-darkPrimary/50'
                        : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh text-editorial-ink dark:text-editorial-darkInk border border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
                    }`}
                  >
                    {chunk.label}
                  </button>
                );
              })}
            </div>

            <div
              className={`min-h-[52px] flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
                allSelected
                  ? 'border-emerald-200 bg-emerald-50/70 text-editorial-success dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-editorial-border/70 bg-editorial-surfaceLow/80 text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh/60 dark:text-editorial-darkInkMuted'
              }`}
            >
              <CharacterAsset
                name={allSelected ? 'nikoCorrect' : 'nikoThinking'}
                alt=""
                size={44}
                unoptimized
                className="!h-10 !w-10 rounded-full bg-editorial-surface dark:bg-editorial-darkSurfaceHigh p-0.5 border border-editorial-border/60 dark:border-editorial-darkBorder"
              />
              {allSelected ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.promptComplete}</span>
                </p>
              ) : (
                <div className="flex flex-1 items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-medium break-keep">
                    {selectedIds.length === heroChunks.length - 1 ? t.nudgeAlmost : t.nudgeStart}
                  </span>
                  <span className="shrink-0 rounded-full border border-editorial-border bg-editorial-surface px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted">
                    {selectedIds.length}/{heroChunks.length}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Warm Cafe Episode Strip */}
          <Link
            href="/bundles"
            className="group flex items-center gap-4 pt-4 border-t border-editorial-border dark:border-editorial-darkBorder"
          >
            <div className="relative w-16 h-16 rounded-md overflow-hidden shrink-0 border border-editorial-border dark:border-editorial-darkBorder">
              <Image
                src="/images/tokyo-morning-cafe.jpg"
                alt={t.episodeTitle}
                fill
                priority
                sizes="64px"
                className="object-cover transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-editorial text-sm sm:text-[15px] font-semibold text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors truncate">
                {t.episodeTitle}
              </span>
              <span className="text-xs sm:text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted truncate">
                {t.episodeMeta}
              </span>
            </div>
          </Link>
        </div>
      </div>

      {/* Compact Editorial Highlights Strip */}
      <div className="mt-8 sm:mt-10 pt-6 border-t border-editorial-border dark:border-editorial-darkBorder grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {highlights.map((item) => (
          <div
            key={item.title}
            className="rounded-lg bg-editorial-surfaceLow/80 dark:bg-editorial-darkSurface border border-editorial-border/70 dark:border-editorial-darkBorder px-4 py-3 flex flex-col gap-0.5"
          >
            <span className="font-sans text-sm font-semibold text-editorial-ink dark:text-editorial-darkInk">
              {item.title}
            </span>
            <span className="font-sans text-xs text-editorial-inkMuted dark:text-editorial-darkInkMuted tabular-nums break-keep">
              {item.detail}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
