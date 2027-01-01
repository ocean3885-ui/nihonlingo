import { BookOpen, HelpCircle, RotateCcw, Sprout } from 'lucide-react';

export const learningCycleSteps = [
  {
    title: '1. Read & Listen',
    desc: 'Real conversations and stories in context.',
    icon: BookOpen,
    bg: 'bg-editorial-secondaryBg dark:bg-editorial-darkSecondaryBg',
  },
  {
    title: '2. Practice',
    desc: 'Engaging quizzes to understand and apply.',
    icon: HelpCircle,
    bg: 'bg-editorial-tertiaryBg dark:bg-editorial-darkTertiaryBg',
  },
  {
    title: '3. Review',
    desc: 'Smart review brings it back to your memory.',
    icon: RotateCcw,
    bg: 'bg-editorial-surfaceMid dark:bg-editorial-darkSurfaceHigh',
  },
  {
    title: '4. Grow',
    desc: 'Track progress and build confidence every day.',
    icon: Sprout,
    bg: 'bg-editorial-secondaryBg/75 dark:bg-editorial-darkSecondaryBg/75',
  },
];
