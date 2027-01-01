import {
  BookOpen,
  Camera,
  Landmark,
  MessageCircle,
  Users,
  Waves,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BundleCopy, Language } from './types';

export const translations: Record<Language, BundleCopy> = {
  ko: {
    title: '일본어 학습 번들',
    description: 'JLPT 단계와 주제별로 구성된 번들을 통해, 짧은 문장과 실제 표현으로 일본어를 자연스럽게 익혀보세요.',
    search: '번들 제목, 주제, 상황을 검색해 보세요...',
    clearSearch: '검색어 지우기',
    categories: '번들 카테고리',
    featured: '이번 주 추천',
    start: '학습 시작',
    preview: '상세보기',
    viewAll: '전체 보기',
    noBundlesTitle: '공개된 번들이 아직 없습니다',
    noBundlesDesc: '새로운 일본어 학습 번들을 준비 중입니다. 조금만 기다려 주세요!',
    bundles: '개 번들',
    items: '문장',
    minutes: '분',
    beginner: '입문',
    journey: '나만의 속도로 시작하는 일본어',
    journeySub: '듣고, 말하고, 익히는 3단계 번들 학습',
    journeySteps: ['오디오 청취', '문장 연습', '단어 복습'],
  },
  en: {
    title: 'Japanese Learning Bundles',
    description: 'Build Japanese naturally with curated bundles organized by JLPT level and everyday themes.',
    search: 'Search bundles, topics, or situations...',
    clearSearch: 'Clear search',
    categories: 'Bundle Categories',
    featured: 'Featured this week',
    start: 'Start Bundle',
    preview: 'Preview',
    viewAll: 'View all',
    noBundlesTitle: 'No published bundles',
    noBundlesDesc: 'New learning bundles are being prepared. Please wait!',
    bundles: 'bundles',
    items: 'items',
    minutes: 'min',
    beginner: 'Beginner',
    journey: 'Start your Japanese journey',
    journeySub: 'Listen, practice, and review—one bundle at a time.',
    journeySteps: ['Audio Stream', 'Sentence Practice', 'Vocabulary Review'],
  },
};

export const categoryStyles: {
  icon: LucideIcon;
  color: string;
  iconColor: string;
}[] = [
  {
    icon: Waves,
    color: 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg',
    iconColor: 'text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk',
  },
  {
    icon: MessageCircle,
    color: 'bg-editorial-tertiaryBg dark:bg-editorial-darkTertiaryBg',
    iconColor: 'text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk',
  },
  {
    icon: Users,
    color: 'bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh',
    iconColor: 'text-editorial-ink dark:text-editorial-darkInk',
  },
  {
    icon: Camera,
    color: 'bg-editorial-surfaceLow dark:bg-editorial-darkSurfaceHigh border border-editorial-border/80 dark:border-editorial-darkBorder',
    iconColor: 'text-editorial-inkMuted dark:text-editorial-darkInkMuted',
  },
  {
    icon: BookOpen,
    color: 'bg-editorial-secondaryBg/70 dark:bg-editorial-darkSecondaryBg/75',
    iconColor: 'text-editorial-secondaryInk dark:text-editorial-darkSecondaryInk',
  },
  {
    icon: Landmark,
    color: 'bg-editorial-tertiaryBg/75 dark:bg-editorial-darkTertiaryBg/75',
    iconColor: 'text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk',
  },
];

export const fallbackImages = [
  '/images/bundle-fallback.webp',
];
