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
      ? 'px-2.5 py-1 text-[11px] font-bold'
      : 'px-3 py-1.5 text-xs font-bold';

  const activeClass =
    'border-[#2f7d4a]/40 bg-[#dff1e5] text-[#2f7d4a] dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';
  const inactiveClass =
    'border-zinc-200 bg-white text-zinc-500 hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200';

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
