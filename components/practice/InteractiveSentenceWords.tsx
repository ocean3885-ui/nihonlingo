'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JapaneseText } from '@/components/japanese/JapaneseText';
import { useJapaneseDisplay } from '@/lib/hooks/use-japanese-display';
import { normalizeRubyTokens, type RubyToken } from '@/lib/japanese/text';
import { tokenizeInteractiveSentence } from '@/lib/practice/interactive-sentence';
import type { SentenceMappedWord, WordUsageDetail } from '@/lib/supabase/services/word-sentence-map';
import { WordInfoSheet, type DisplayLanguage, type WordUsageCopy } from '@/components/words/WordInfoSheet';

const wordDetailCache = new Map<number, WordUsageDetail>();

const practiceWordCopy: Record<DisplayLanguage, WordUsageCopy> = {
  ko: {
    words: '연결 단어',
    sheetTitle: '단어 정보',
    usedForm: '사용 형태',
    meaning: '뜻',
    examples: '사용된 문장',
    noExamples: '아직 연결된 문장이 없습니다.',
    close: '닫기',
    pos: '품사',
  },
  en: {
    words: 'Related words',
    sheetTitle: 'Word info',
    usedForm: 'Used form',
    meaning: 'Meaning',
    examples: 'Example sentences',
    noExamples: 'No linked sentences yet.',
    close: 'Close',
    pos: 'POS',
  },
};

export function useWordDetailSheet(initialDetails?: WordUsageDetail[]) {
  const [selectedMapping, setSelectedMapping] = useState<SentenceMappedWord | null>(null);
  const [loadedDetail, setLoadedDetail] = useState<WordUsageDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const activeWordIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!initialDetails?.length) return;
    for (const detail of initialDetails) {
      wordDetailCache.set(detail.word_id, detail);
    }
  }, [initialDetails]);

  const openWord = useCallback((mapping: SentenceMappedWord) => {
    const wordId = mapping.word_id;
    activeWordIdRef.current = wordId;
    setSelectedMapping(mapping);

    const cached = wordDetailCache.get(wordId);
    if (cached) {
      setLoadedDetail(cached);
      setIsLoadingDetail(false);
      return;
    }

    setLoadedDetail(null);
    setIsLoadingDetail(true);

    fetch(`/api/words/${wordId}/usage`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { detail?: WordUsageDetail } | null) => {
        if (body?.detail) {
          wordDetailCache.set(wordId, body.detail);
          if (activeWordIdRef.current === wordId) {
            setLoadedDetail(body.detail);
          }
        }
      })
      .catch((error) => {
        console.error('Failed to load word usage detail:', error);
      })
      .finally(() => {
        if (activeWordIdRef.current === wordId) {
          setIsLoadingDetail(false);
        }
      });
  }, []);

  const closeSheet = useCallback(() => {
    activeWordIdRef.current = null;
    setSelectedMapping(null);
    setLoadedDetail(null);
    setIsLoadingDetail(false);
  }, []);

  const activeDetail = useMemo<WordUsageDetail | null>(() => {
    if (!selectedMapping) return null;
    if (loadedDetail && loadedDetail.word_id === selectedMapping.word_id) {
      return loadedDetail;
    }
    return {
      word_id: selectedMapping.word_id,
      word: selectedMapping.word,
      reading: selectedMapping.reading ?? null,
      romaji: selectedMapping.romaji ?? null,
      jlpt_level: selectedMapping.jlpt_level ?? null,
      audio_url: null,
      meaning_ko: selectedMapping.meaning_ko,
      meaning_en: selectedMapping.meaning_en,
      pos: selectedMapping.pos,
      gender: null,
      difficulty: null,
      sentences: [],
    };
  }, [loadedDetail, selectedMapping]);

  return {
    selectedMapping,
    activeDetail,
    isLoadingDetail,
    openWord,
    closeSheet,
  };
}

type RubySpan = {
  start: number;
  end: number;
  surface: string;
  reading?: string;
};

function buildRubySpans(sentence: string, rubyTokens: RubyToken[]): RubySpan[] | null {
  if (!rubyTokens.length) return null;
  if (rubyTokens.map((token) => token.surface).join('') !== sentence) return null;

  const spans: RubySpan[] = [];
  let cursor = 0;
  for (const token of rubyTokens) {
    const start = cursor;
    const end = start + token.surface.length;
    spans.push({ start, end, surface: token.surface, reading: token.reading || undefined });
    cursor = end;
  }
  return spans;
}

function renderTextRangeWithRuby(
  sentence: string,
  start: number,
  end: number,
  rubySpans: RubySpan[] | null,
  showFurigana: boolean,
  keyPrefix: string,
): React.ReactNode {
  if (!showFurigana || !rubySpans) {
    return sentence.slice(start, end);
  }

  const nodes: React.ReactNode[] = [];
  let cursor = start;

  for (let i = 0; i < rubySpans.length; i += 1) {
    const span = rubySpans[i];
    if (span.end <= start) continue;
    if (span.start >= end) break;

    if (span.start >= start && span.end <= end) {
      if (span.start > cursor) {
        nodes.push(<span key={`${keyPrefix}-pre-${i}`}>{sentence.slice(cursor, span.start)}</span>);
      }
      if (span.reading && span.reading !== span.surface) {
        nodes.push(
          <ruby key={`${keyPrefix}-r-${i}`} className="ruby-align-center">
            {span.surface}
            <rt className="text-[0.55em] font-medium leading-none tracking-normal text-current opacity-80">{span.reading}</rt>
          </ruby>,
        );
      } else {
        nodes.push(<span key={`${keyPrefix}-s-${i}`}>{span.surface}</span>);
      }
      cursor = span.end;
    } else {
      const sliceStart = Math.max(cursor, span.start);
      const sliceEnd = Math.min(end, span.end);
      if (sliceEnd > sliceStart) {
        nodes.push(<span key={`${keyPrefix}-p-${i}`}>{sentence.slice(sliceStart, sliceEnd)}</span>);
        cursor = sliceEnd;
      }
    }
  }

  if (cursor < end) {
    nodes.push(<span key={`${keyPrefix}-tail`}>{sentence.slice(cursor, end)}</span>);
  }

  return nodes;
}

export function InteractiveSentenceText({
  sentence,
  words,
  interactive,
  onSelectWord,
  rubyTokens,
  reading,
  romaji,
}: {
  sentence: string;
  words?: SentenceMappedWord[];
  interactive: boolean;
  onSelectWord: (mapping: SentenceMappedWord) => void;
  rubyTokens?: RubyToken[] | unknown;
  reading?: string | null;
  romaji?: string | null;
}) {
  const { showFurigana, showRomaji } = useJapaneseDisplay();
  const normalizedRubyTokens = useMemo(() => normalizeRubyTokens(rubyTokens), [rubyTokens]);
  const rubySpans = useMemo(() => buildRubySpans(sentence, normalizedRubyTokens), [sentence, normalizedRubyTokens]);
  const { segments } = useMemo(
    () => tokenizeInteractiveSentence(sentence, interactive && words ? words : []),
    [sentence, words, interactive],
  );
  const trimmedRomaji = romaji?.trim() || '';

  if (!interactive || !words?.length) {
    return (
      <JapaneseText
        text={sentence}
        rubyTokens={normalizedRubyTokens}
        reading={reading}
        romaji={romaji}
      />
    );
  }

  let cursor = 0;
  const content = segments.map((segment, idx) => {
    const start = cursor;
    const end = start + segment.text.length;
    cursor = end;

    if (segment.type === 'text') {
      return (
        <span key={`t-${idx}`}>
          {renderTextRangeWithRuby(sentence, start, end, rubySpans, showFurigana, `t-${idx}`)}
        </span>
      );
    }

    return (
      <button
        key={`w-${idx}-${segment.mapping.word_id}`}
        type="button"
        data-enter-ignore="true"
        onClick={() => onSelectWord(segment.mapping)}
        className="-mx-0.5 inline cursor-pointer rounded-md px-0.5 text-left underline decoration-[#3f8d54]/65 decoration-dashed decoration-2 underline-offset-4 transition hover:bg-emerald-50 hover:text-[#2f7d4a] hover:decoration-solid focus:outline-none focus:ring-2 focus:ring-emerald-400/60 dark:decoration-emerald-400/65 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300"
      >
        {renderTextRangeWithRuby(sentence, start, end, rubySpans, showFurigana, `w-${idx}`)}
      </button>
    );
  });

  if (showRomaji && trimmedRomaji) {
    return (
      <span className="inline-flex flex-col">
        <span className="font-jp">{content}</span>
        <span className="mt-1 text-[0.7em] font-normal tracking-normal opacity-75">{trimmedRomaji}</span>
      </span>
    );
  }

  return <span className="font-jp">{content}</span>;
}

export function InteractiveSentenceExtras({
  sentence,
  words,
  interactive,
  language,
  onSelectWord,
  className = 'mt-2',
}: {
  sentence: string;
  words?: SentenceMappedWord[];
  interactive: boolean;
  language: DisplayLanguage;
  onSelectWord: (mapping: SentenceMappedWord) => void;
  className?: string;
}) {
  const { segments, unmatchedWords } = useMemo(
    () => tokenizeInteractiveSentence(sentence, interactive && words ? words : []),
    [sentence, words, interactive],
  );

  if (!interactive || !words?.length) return null;

  const hasInlineMatches = segments.some((segment) => segment.type === 'word');
  if (!hasInlineMatches && unmatchedWords.length === 0) return null;

  return (
    <div className={className}>
      {hasInlineMatches && (
        <p className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
          {language === 'ko'
            ? '밑줄 친 단어를 눌러 단어 정보를 확인해보세요'
            : 'Tap underlined words for word details'}
        </p>
      )}
      {unmatchedWords.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {unmatchedWords.map((word) => (
            <button
              key={`unmatched-${word.word_id}`}
              type="button"
              data-enter-ignore="true"
              onClick={() => onSelectWord(word)}
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-xs font-semibold text-[#2f7d4a] transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <span>{word.used_as || word.word}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function PracticeWordInfoSheet({
  detail,
  mapping,
  language,
  isLoadingExamples,
  onClose,
}: {
  detail: WordUsageDetail | null;
  mapping: SentenceMappedWord | null;
  language: DisplayLanguage;
  isLoadingExamples: boolean;
  onClose: () => void;
}) {
  if (!detail) return null;

  return (
    <WordInfoSheet
      selectedWord={detail}
      selectedMapping={mapping}
      language={language}
      copy={practiceWordCopy[language]}
      isLoadingExamples={isLoadingExamples}
      onClose={onClose}
    />
  );
}
