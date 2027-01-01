import Link from 'next/link';

export function SectionHeader({
  title,
  href,
  actionLabel = 'View all',
  titleClassName = 'font-editorial text-xl sm:text-2xl font-semibold text-editorial-ink dark:text-editorial-darkInk',
  actionClassName,
}: {
  title: string;
  href?: string;
  actionLabel?: string;
  titleClassName?: string;
  actionClassName?: string;
}) {
  const actionClasses = actionClassName ||
    'rounded-full border border-editorial-border bg-editorial-surface px-4 py-1.5 font-sans text-xs sm:text-sm font-semibold text-editorial-inkMuted transition-colors hover:border-editorial-primary hover:text-editorial-primary dark:border-editorial-darkBorder dark:bg-editorial-darkSurface dark:text-editorial-darkInkMuted dark:hover:border-editorial-darkPrimary dark:hover:text-editorial-darkPrimary';

  return (
    <div className="flex items-center justify-between gap-4">
      <h2 className={titleClassName}>{title}</h2>
      {href && (
        <Link
          href={href}
          className={actionClasses}
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
