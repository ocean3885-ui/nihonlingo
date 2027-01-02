import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import type { Word } from './words.types';
import { TARGET_DISTRACTOR_COUNT } from './words.constants';
import { formatDifficulty, formatPOS, getMeaningDisplay } from './words.utils';

interface WordCardProps {
  word: Word;
  deleting: boolean;
  onDelete: (id: number) => void;
}

export default function WordCard({ word, deleting, onDelete }: WordCardProps) {
  const showReading = Boolean(word.reading && word.reading.trim() !== '' && word.reading !== word.word);
  const showGender = Boolean(word.lang_code !== 'ja' && word.gender && word.gender !== 'null');
  const isLowDistractors = (word.distractor_count ?? 0) < TARGET_DISTRACTOR_COUNT;

  return (
    <div className="group relative overflow-hidden rounded-lg border border-editorial-border bg-editorial-surface transition-colors hover:border-editorial-primary/60 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:hover:border-editorial-darkPrimary/60">
      <Link href={`/admin/words/${word.id}`} className="block p-4 transition-colors hover:bg-editorial-surfaceLow/60 dark:hover:bg-editorial-darkSurfaceHigh/40">
        <div className="mb-2.5 flex items-start justify-between">
          <div className="flex flex-wrap gap-1.5">
            <span className="rounded-full border border-editorial-border/80 bg-editorial-surfaceLow px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted">
              {word.lang_code}
            </span>
            {word.pos.map((pos, index) => (
              <span
                key={`${pos}-${index}`}
                className="rounded-full border border-editorial-border/80 bg-editorial-surfaceLow px-2 py-0.5 font-sans text-[10px] font-medium text-editorial-inkMuted dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceHigh dark:text-editorial-darkInkMuted"
              >
                {formatPOS(pos)}
              </span>
            ))}
            <span className="rounded-full bg-editorial-secondaryBg px-2 py-0.5 font-sans text-[10px] font-semibold text-editorial-secondaryInk dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkSecondaryInk">
              {formatDifficulty(word.difficulty, word.jlpt_level)}
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 font-sans text-[10px] font-semibold ${
                word.is_verified
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300'
                  : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300'
              }`}
            >
              {word.is_verified ? '검수 완료' : '검수 대기'}
            </span>
          </div>
          <div className="h-6 w-6 shrink-0" />
        </div>

        <h3 className="flex flex-wrap items-baseline gap-2 font-jp text-lg font-bold text-editorial-ink dark:text-editorial-darkInk">
          <span>{word.word}</span>
          {showGender && (
            <span className="font-sans text-xs font-normal text-editorial-inkMuted dark:text-editorial-darkInkMuted">({word.gender})</span>
          )}
        </h3>
        {showReading && (
          <p className="mt-0.5 font-jp text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            {word.reading}
          </p>
        )}

        <div className="mt-1.5 space-y-0.5">
          <p className="font-sans text-sm font-medium text-editorial-ink dark:text-editorial-darkInk">
            {getMeaningDisplay(word.meaning_ko)}
          </p>
          <p className="font-sans text-[11px] italic text-editorial-inkMuted dark:text-editorial-darkInkMuted">
            {getMeaningDisplay(word.meaning_en)}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-editorial-border/60 pt-3 font-mono text-[11px] tabular-nums text-editorial-inkMuted dark:border-editorial-darkBorder dark:text-editorial-darkInkMuted">
          <div className="flex items-center gap-2">
            <span>ID: {word.id}</span>
            <span className="text-editorial-border dark:text-editorial-darkBorder">•</span>
            <span className="font-semibold text-editorial-tertiaryInk dark:text-editorial-darkTertiaryInk">
              <span className="font-sans font-medium">문장</span> {word.sentence_count || 0}
            </span>
            <span className="text-editorial-border dark:text-editorial-darkBorder">•</span>
            <span
              className={
                isLowDistractors
                  ? 'font-semibold text-editorial-primary dark:text-editorial-darkPrimary'
                  : 'text-editorial-inkMuted dark:text-editorial-darkInkMuted'
              }
            >
              <span className="font-sans font-medium">오답</span> {word.distractor_count || 0}
            </span>
          </div>
        </div>
      </Link>

      <div className="absolute right-3 top-3 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
        <button
          type="button"
          onClick={() => onDelete(word.id)}
          disabled={deleting}
          aria-label="단어 삭제"
          className="rounded-lg p-1.5 text-editorial-inkMuted transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-50 dark:text-editorial-darkInkMuted dark:hover:bg-red-950/40 dark:hover:text-red-300"
          title="삭제"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
