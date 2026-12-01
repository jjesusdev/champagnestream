import type { UnifiedMediaItem } from "@repo/catalog";
import { PosterCard } from "./poster-card";

interface MediaGridProps {
  items: UnifiedMediaItem[];
  title: string;
  emptyMessage?: string;
  page?: number;
  totalPages?: number;
  basePath?: string;
}

export function MediaGrid({
  items,
  title,
  emptyMessage = "Nothing here yet. Add a TMDB API key to populate this catalog.",
  page = 1,
  totalPages = 1,
  basePath,
}: MediaGridProps) {
  return (
    <section className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-3xl font-bold text-white">{title}</h1>
        {items.length > 0 ? (
          <p className="text-sm text-white/50">
            Page {page} of {totalPages}
          </p>
        ) : null}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-watched-border bg-watched-card/40 p-12 text-center">
          <p className="text-white/60">{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {items.map((item) => (
            <PosterCard key={`${item.type}-${item.id}`} item={item} />
          ))}
        </div>
      )}

      {basePath && totalPages > 1 ? (
        <nav className="flex items-center justify-center gap-4 pt-4" aria-label="Pagination">
          {page > 1 ? (
            <a
              className="rounded-md border border-watched-border px-4 py-2 text-sm text-white/70 hover:text-white"
              href={`${basePath}?page=${page - 1}`}
            >
              ← Previous
            </a>
          ) : null}
          {page < totalPages ? (
            <a
              className="rounded-md border border-watched-border px-4 py-2 text-sm text-white/70 hover:text-white"
              href={`${basePath}?page=${page + 1}`}
            >
              Next →
            </a>
          ) : null}
        </nav>
      ) : null}
    </section>
  );
}
