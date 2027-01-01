import { BookOpen } from 'lucide-react';

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="mt-8 rounded-lg border border-dashed border-editorial-border bg-editorial-surfaceLow/60 p-12 text-center dark:border-editorial-darkBorder dark:bg-editorial-darkSurfaceLow">
      <BookOpen className="mx-auto mb-4 h-12 w-12 text-editorial-inkMuted/40 dark:text-editorial-darkInkMuted/40" />
      <h2 className="font-editorial text-xl font-semibold text-editorial-ink dark:text-editorial-darkInk">{title}</h2>
      <p className="mt-2 text-sm text-editorial-inkMuted dark:text-editorial-darkInkMuted">{description}</p>
    </div>
  );
}
