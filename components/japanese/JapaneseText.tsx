'use client';

import { useJapaneseDisplay } from '@/lib/hooks/use-japanese-display';
import {
  hasJapaneseCharacters,
  hasKanji,
  normalizeRubyTokens,
  type RubyToken,
} from '@/lib/japanese/text';

interface JapaneseTextProps {
  text: string;
  reading?: string | null;
  romaji?: string | null;
  rubyTokens?: RubyToken[] | unknown;
  inline?: boolean;
  showFuriganaOverride?: boolean;
  showRomajiOverride?: boolean;
  className?: string;
  rtClassName?: string;
  romajiClassName?: string;
}

export function JapaneseText({
  text,
  reading,
  romaji,
  rubyTokens,
  inline = false,
  showFuriganaOverride,
  showRomajiOverride,
  className = '',
  rtClassName = '',
  romajiClassName = '',
}: JapaneseTextProps) {
  const display = useJapaneseDisplay();
  const showFurigana = showFuriganaOverride ?? display.showFurigana;
  const showRomaji = showRomajiOverride ?? display.showRomaji;
  const normalizedTokens = normalizeRubyTokens(rubyTokens);
  const isJapanese = hasJapaneseCharacters(text);
  const baseClass = `${isJapanese ? 'font-jp' : ''} ${className}`.trim();
  const effectiveRtClass = `text-[0.55em] font-medium leading-none tracking-normal text-current opacity-80 ${rtClassName}`.trim();

  const trimmedReading = reading?.trim() || '';
  const trimmedRomaji = romaji?.trim() || '';

  let renderedMain: React.ReactNode = text;

  if (showFurigana && normalizedTokens.length > 0) {
    renderedMain = normalizedTokens.map((token, idx) =>
      token.reading && token.reading !== token.surface ? (
        <ruby key={`${idx}-${token.surface}`} className="ruby-align-center">
          {token.surface}
          <rt className={effectiveRtClass}>{token.reading}</rt>
        </ruby>
      ) : (
        <span key={`${idx}-${token.surface}`}>{token.surface}</span>
      ),
    );
  } else if (showFurigana && trimmedReading && trimmedReading !== text && hasKanji(text)) {
    renderedMain = (
      <ruby className="ruby-align-center">
        {text}
        <rt className={effectiveRtClass}>{trimmedReading}</rt>
      </ruby>
    );
  }

  if (inline) {
    return <span className={baseClass}>{renderedMain}</span>;
  }

  return (
    <span className="inline-flex flex-col">
      <span className={baseClass}>{renderedMain}</span>
      {showRomaji && trimmedRomaji && (
        <span className={`mt-1 text-[0.75em] font-normal tracking-normal opacity-75 ${romajiClassName}`.trim()}>
          {trimmedRomaji}
        </span>
      )}
    </span>
  );
}
