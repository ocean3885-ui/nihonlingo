'use client';

import { useState } from 'react';
import Link from 'next/link';
import { getBundleLevelDisplay } from '@/lib/bundle-level';
import {
  getBundleDescription,
  getBundleTitle,
  bundleItemCount,
} from '@/app/bundles/bundle-utils';
import type { BundleCategoryRow, BundleRow, Language } from '@/app/bundles/types';

type JlptStage = {
  level: number;
  ko: string;
  en: string;
};

const jlptStages: JlptStage[] = [
  { level: 1, ko: '입문 · 히라가나', en: 'Beginner · Kana' },
  { level: 2, ko: 'N5 · 기초 회화', en: 'N5 · Basics' },
  { level: 3, ko: 'N4 · 일상 여행', en: 'N4 · Daily & Travel' },
  { level: 4, ko: 'N3 · 스토리', en: 'N3 · Stories' },
  { level: 5, ko: 'N2 · 비즈니스', en: 'N2 · Business' },
  { level: 6, ko: 'N1 · 고급 독해', en: 'N1 · Advanced' },
];

type PreviewCard = {
  id: string;
  href: string;
  level: number;
  levelBadge: string;
  isPremium: boolean;
  title: string;
  description: string;
  sentenceCount: number;
};

const curatedPreviewBundles: Record<Language, PreviewCard[]> = {
  ko: [
    {
      id: 'preview-cafe',
      href: '/bundles',
      level: 2,
      levelBadge: 'N5',
      isPremium: false,
      title: '카페에서 주문하기',
      description: '음료 사이즈, 옵션, 결제까지 바로 쓰는 카페 회화.',
      sentenceCount: 12,
    },
    {
      id: 'preview-travel',
      href: '/bundles',
      level: 3,
      levelBadge: 'N4',
      isPremium: false,
      title: '도쿄 여행 필수 회화',
      description: '길 묻기, 맛집 예약, 호텔 체크인 실전 표현 모음.',
      sentenceCount: 18,
    },
    {
      id: 'preview-business',
      href: '/bundles',
      level: 5,
      levelBadge: 'N2',
      isPremium: true,
      title: '직장 일상 비즈니스',
      description: '미팅 보고, 정중한 부탁, 비즈니스 메일 핵심 구문.',
      sentenceCount: 15,
    },
    {
      id: 'preview-story',
      href: '/bundles',
      level: 4,
      levelBadge: 'N3',
      isPremium: true,
      title: '짧은 일본어 스토리',
      description: '교토의 작은 빵집에서 펼쳐지는 따뜻한 단편 이야기.',
      sentenceCount: 10,
    },
  ],
  en: [
    {
      id: 'preview-cafe',
      href: '/bundles',
      level: 2,
      levelBadge: 'N5',
      isPremium: false,
      title: 'Ordering at a Cafe',
      description: 'Practical cafe Japanese covering sizes, options, and paying.',
      sentenceCount: 12,
    },
    {
      id: 'preview-travel',
      href: '/bundles',
      level: 3,
      levelBadge: 'N4',
      isPremium: false,
      title: 'Tokyo Travel Essentials',
      description: 'Asking directions, restaurant bookings, and hotel check-ins.',
      sentenceCount: 18,
    },
    {
      id: 'preview-business',
      href: '/bundles',
      level: 5,
      levelBadge: 'N2',
      isPremium: true,
      title: 'Everyday Business Japanese',
      description: 'Meeting updates, polite requests, and core workplace email phrases.',
      sentenceCount: 15,
    },
    {
      id: 'preview-story',
      href: '/bundles',
      level: 4,
      levelBadge: 'N3',
      isPremium: true,
      title: 'Short Japanese Stories',
      description: 'Warm bite-sized fiction set inside a small Kyoto bakery.',
      sentenceCount: 10,
    },
  ],
};

const translations = {
  ko: {
    title: 'JLPT 단계별 커리큘럼 & 테마 번들',
    subtitle: '내 수준에 맞는 단계를 선택하고 관심 있는 주제부터 시작하세요.',
    viewAll: '모든 번들 보기 →',
    free: '무료',
    premium: '프리미엄',
    countSuffix: '개 문장',
  },
  en: {
    title: 'JLPT Curriculum & Themed Bundles',
    subtitle: 'Choose your level and start with a topic that interests you.',
    viewAll: 'View all bundles →',
    free: 'Free',
    premium: 'Premium',
    countSuffix: ' sentences',
  },
};

export default function BundleCategoriesSection({
  categories: _categories,
  bundles,
  lang = 'ko',
}: {
  categories: BundleCategoryRow[];
  bundles: BundleRow[];
  lang?: Language;
}) {
  const t = translations[lang];
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);

  const liveCards: PreviewCard[] = bundles.map((bundle) => {
    const levelInfo = getBundleLevelDisplay(bundle.level, lang);
    return {
      id: bundle.id,
      href: `/bundles/${bundle.id}`,
      level: levelInfo.value,
      levelBadge: levelInfo.shortLabel,
      isPremium: bundle.access_level === 'premium',
      title: getBundleTitle(bundle, lang),
      description: getBundleDescription(bundle, lang),
      sentenceCount: bundleItemCount(bundle),
    };
  });

  const filteredLiveCards =
    selectedLevel === null
      ? liveCards
      : liveCards.filter((card) => card.level === selectedLevel);

  const previewPool = curatedPreviewBundles[lang];
  const filteredPreviewCards =
    selectedLevel === null
      ? previewPool
      : previewPool.filter((card) => card.level === selectedLevel);

  const displayCards = (
    filteredLiveCards.length > 0
      ? filteredLiveCards
      : filteredPreviewCards.length > 0
        ? filteredPreviewCards
        : liveCards.length > 0
          ? liveCards
          : previewPool
  ).slice(0, 4);

  return (
    <section
      id="bundles"
      className="max-w-[1240px] mx-auto px-5 sm:px-8 lg:px-16 py-16 sm:py-20"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div className="flex flex-col gap-1.5">
          <h2 className="font-editorial text-2xl sm:text-3xl lg:text-[36px] lg:leading-[46px] font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk break-keep">
            {t.title}
          </h2>
          <p className="text-sm sm:text-[15px] text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
            {t.subtitle}
          </p>
        </div>

        <Link
          href="/bundles"
          className="text-sm font-semibold text-editorial-primary dark:text-editorial-darkPrimary hover:underline shrink-0 w-fit"
        >
          {t.viewAll}
        </Link>
      </div>

      {/* 6-Stage JLPT Pills */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 mb-8">
        {jlptStages.map((stage, index) => {
          const isActive =
            selectedLevel === null ? index === 0 : selectedLevel === stage.level;
          return (
            <button
              key={stage.level}
              type="button"
              aria-pressed={selectedLevel === stage.level}
              onClick={() =>
                setSelectedLevel((prev) => (prev === stage.level ? null : stage.level))
              }
              className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                isActive
                  ? 'bg-editorial-primary dark:bg-editorial-darkPrimary text-white dark:text-editorial-darkPrimaryInk'
                  : 'bg-editorial-surfaceLow dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder text-editorial-ink dark:text-editorial-darkInk hover:border-editorial-primary/50 dark:hover:border-editorial-darkPrimary/50'
              }`}
            >
              {stage[lang]}
            </button>
          );
        })}
      </div>

      {/* 4-Column Bundle Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 items-stretch">
        {displayCards.map((card) => (
          <Link
            key={card.id}
            href={card.href}
            className="group p-6 rounded-lg bg-editorial-surface dark:bg-editorial-darkSurface border border-editorial-border dark:border-editorial-darkBorder hover:border-editorial-primary/60 dark:hover:border-editorial-darkPrimary/60 flex flex-col justify-between gap-5 h-full transition-colors"
          >
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk font-mono text-xs font-medium">
                  {card.levelBadge}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                    card.isPremium
                      ? 'bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh text-editorial-inkMuted dark:text-editorial-darkInkMuted'
                      : 'bg-editorial-success text-white'
                  }`}
                >
                  {card.isPremium ? t.premium : t.free}
                </span>
              </div>

              <h3 className="font-editorial text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk group-hover:text-editorial-primary dark:group-hover:text-editorial-darkPrimary transition-colors break-keep">
                {card.title}
              </h3>

              <p className="text-sm leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted line-clamp-2 break-keep">
                {card.description}
              </p>
            </div>

            <span className="font-mono text-xs sm:text-[13px] font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted tabular-nums">
              {card.sentenceCount}
              {t.countSuffix}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
