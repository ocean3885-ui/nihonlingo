'use client';

import { useJapaneseDisplay } from '@/lib/hooks/use-japanese-display';

interface JapaneseDisplayToggleProps {
  language?: 'ko' | 'en';
  variant?: 'default' | 'compact';
  className?: string;
}

export function JapaneseDisplayToggle({
  language = 'ko',
  variant = 'default',
  className = '',
}: JapaneseDisplayToggleProps) {
  const { showFurigana, showRomaji, toggleFurigana, toggleRomaji } = useJapaneseDisplay();

  const furiganaLabel = language === 'en' ? 'Furigana' : '후리가나';
  const romajiLabel = language === 'en' ? 'Romaji' : '로마자';

  const sizeClass =
    variant === 'compact'
      ? 'px-2.5 py-1 font-sans text-xs font-semibold leading-none'
      : 'px-3 py-1.5 font-sans text-xs font-semibold leading-none';

  const activeClass =
    'border-editorial-primary/40 bg-editorial-secondaryBg text-editorial-secondaryInk dark:border-editorial-darkPrimary/40 dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk';
  const inactiveClass =
    'border-editorial-border bg-editorial-surface text-editorial-inkMuted hover:border-editorial-primary/40 hover:text-editorial-ink dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary/40 dark:hover:text-editorial-darkInk';

  return (
    <div className={`inline-flex flex-wrap items-center gap-1.5 ${className}`} role="group" aria-label={language === 'en' ? 'Japanese display options' : '일본어 표기 설정'}>
      <button
        type="button"
        data-enter-ignore="true"
        aria-pressed={showFurigana}
        onClick={toggleFurigana}
        className={`rounded-full border transition ${sizeClass} ${showFurigana ? activeClass : inactiveClass}`}
      >
        {furiganaLabel}
      </button>
      <button
        type="button"
        data-enter-ignore="true"
        aria-pressed={showRomaji}
        onClick={toggleRomaji}
        className={`rounded-full border transition ${sizeClass} ${showRomaji ? activeClass : inactiveClass}`}
      >
        {romajiLabel}
      </button>
    </div>
  );
}
