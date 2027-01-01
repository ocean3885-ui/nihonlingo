import { Search, X } from 'lucide-react';
import type { BundleCopy, Language } from '../types';

export function BundlesHero({
  copy,
  language,
  searchQuery,
  setSearchQuery,
  totalBundles,
  totalCategories,
  totalSentences,
}: {
  copy: BundleCopy;
  language: Language;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  totalBundles: number;
  totalCategories: number;
  totalSentences: number;
}) {
  const ko = language === 'ko';

  return (
    <section className="flex flex-col gap-4 pt-6 pb-4 md:pt-8 md:pb-5 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
      {/* Left: Compact Editorial Title, Description & Live Stats */}
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-1.5 font-sans text-xs font-semibold text-editorial-primary dark:text-editorial-darkPrimary">
          <span>{ko ? 'JLPT 입문–N1' : 'JLPT Beginner–N1'}</span>
          <span className="text-editorial-inkMuted/50 dark:text-editorial-darkInkMuted/50">·</span>
          <span className="font-jp font-bold">テーマ別バンドル</span>
        </p>

        <h1 className="mt-1.5 font-editorial text-2xl font-semibold tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-3xl lg:text-[34px] break-keep">
          {copy.title}
        </h1>

        <p className="mt-1.5 max-w-2xl font-sans text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {copy.description}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted">
          <span>
            {ko ? (
              <>
                공개 번들 <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{totalBundles}</strong>개
              </>
            ) : (
              <>
                <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{totalBundles}</strong> bundles
              </>
            )}
          </span>
          <span className="text-editorial-border dark:text-editorial-darkBorder">·</span>
          <span>
            {ko ? (
              <>
                수록 문장 <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{totalSentences}</strong>개
              </>
            ) : (
              <>
                <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{totalSentences}</strong> sentences
              </>
            )}
          </span>
          <span className="text-editorial-border dark:text-editorial-darkBorder">·</span>
          <span>
            {ko ? (
              <>
                카테고리 <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{totalCategories}</strong>개
              </>
            ) : (
              <>
                <strong className="font-mono font-semibold tabular-nums text-editorial-ink dark:text-editorial-darkInk">{totalCategories}</strong> categories
              </>
            )}
          </span>
        </div>
      </div>

      {/* Right: Compact Pill Search Input */}
      <div className="flex w-full shrink-0 items-center gap-2.5 rounded-full border border-editorial-border bg-editorial-surface px-4 py-2.5 transition-all focus-within:border-editorial-primary focus-within:ring-2 focus-within:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:focus-within:border-editorial-darkPrimary dark:focus-within:ring-editorial-darkSecondaryBg/40 lg:w-[340px] xl:w-[380px]">
        <Search className="h-4 w-4 shrink-0 text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={copy.search}
          className="w-full bg-transparent text-sm text-editorial-ink placeholder:text-editorial-inkMuted/60 outline-none dark:text-editorial-darkInk dark:placeholder:text-editorial-darkInkMuted/60"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label={copy.clearSearch}
            title={copy.clearSearch}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-editorial-inkMuted transition hover:bg-editorial-surfaceLow hover:text-editorial-ink focus:outline-none focus:ring-2 focus:ring-editorial-primary/40 dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkInk"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
