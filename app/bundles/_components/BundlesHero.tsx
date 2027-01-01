import { BookOpen, Headphones, PenLine, Search, X } from 'lucide-react';
import type { BundleCopy } from '../types';

const journeyIcons = [Headphones, PenLine, BookOpen] as const;

export function BundlesHero({
  copy,
  searchQuery,
  setSearchQuery,
}: {
  copy: BundleCopy;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}) {
  return (
    <section className="grid gap-8 pb-2 pt-8 md:py-12 lg:grid-cols-[1fr_0.85fr] lg:items-center">
      {/* Title & Search Column */}
      <div>
        <h1 className="font-editorial text-4xl font-semibold leading-tight tracking-tight text-editorial-ink dark:text-editorial-darkInk sm:text-5xl lg:text-[52px] break-keep">
          {copy.title}
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-editorial-inkMuted dark:text-editorial-darkInkMuted sm:text-lg break-keep">
          {copy.description}
        </p>

        {/* Interactive Search Bar */}
        <div className="mt-6 flex max-w-xl items-center gap-3 rounded-full border border-editorial-border bg-editorial-surface px-5 py-3 transition-all focus-within:border-editorial-primary focus-within:ring-2 focus-within:ring-editorial-secondaryBg/70 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:focus-within:border-editorial-darkPrimary dark:focus-within:ring-editorial-darkSecondaryBg/40 md:mt-8 md:py-3.5">
          <Search className="h-5 w-5 shrink-0 text-editorial-inkMuted/70 dark:text-editorial-darkInkMuted/70" />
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
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-editorial-inkMuted transition hover:bg-editorial-surfaceLow hover:text-editorial-ink focus:outline-none focus:ring-2 focus:ring-editorial-primary/40 dark:text-editorial-darkInkMuted dark:hover:bg-editorial-darkSurfaceHigh dark:hover:text-editorial-darkInk"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Journey Steps Card */}
      <div className="hidden rounded-lg border border-editorial-border bg-editorial-surfaceLow p-7 dark:border-editorial-darkBorder dark:bg-editorial-darkSurface lg:block">
        <p className="font-editorial text-center text-lg font-semibold text-editorial-ink dark:text-editorial-darkInk break-keep">
          {copy.journey}
        </p>
        <p className="mt-1.5 text-center text-xs font-medium text-editorial-inkMuted dark:text-editorial-darkInkMuted break-keep">
          {copy.journeySub}
        </p>

        {/* 3 Step columns */}
        <div className="mt-7 grid grid-cols-3 gap-4 text-center">
          {copy.journeySteps.map((stepTitle, idx) => (
            <JourneyStep
              key={stepTitle}
              icon={journeyIcons[idx]}
              title={stepTitle}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function JourneyStep({
  icon: Icon,
  title,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}) {
  return (
    <div className="flex flex-col items-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-editorial-secondaryBg text-editorial-primary transition duration-200 hover:scale-105 dark:bg-editorial-darkSecondaryBg dark:text-editorial-darkPrimary">
        <Icon className="h-6 w-6" />
      </div>
      <p className="mt-3 font-sans text-xs font-semibold text-editorial-ink dark:text-editorial-darkInk whitespace-nowrap">
        {title}
      </p>
    </div>
  );
}
