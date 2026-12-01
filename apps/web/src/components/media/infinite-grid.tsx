"use client";

import { useEffect, useMemo, useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { UnifiedMediaItem } from "@repo/catalog";
import { PosterCard } from "./poster-card";

/**
 * Paginated grid. Page 1 arrives from the RSC render and seeds the query, so the
 * first paint has content and no request is wasted. The sentinel below the grid
 * pulls the next page with a 600px margin — roughly one row before the user
 * reaches the bottom, which is when a request should already be in flight.
 *
 * No virtualization on purpose: the grid lives inside a nested scroll container
 * (`main.overflow-y-auto` on /home) and row-chunked virtualization breaks against
 * a measured container width. IntersectionObserver pagination is the right tool
 * until a list is long enough to prove otherwise.
 */

interface CatalogPage {
  items: UnifiedMediaItem[];
  page: number;
  totalPages: number;
  hasMore: boolean;
}

interface InfiniteGridProps {
  kind: "movies" | "shows" | "anime";
  title: string;
  initialPage: CatalogPage;
  sort?: string;
  emptyMessage?: string;
}

async function fetchPage(kind: string, page: number, sort?: string): Promise<CatalogPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (sort) params.set("sort", sort);

  const response = await fetch(`/api/catalog/${kind}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Catalog request failed (${response.status})`);
  }
  return (await response.json()) as CatalogPage;
}

export function InfiniteGrid({
  kind,
  title,
  initialPage,
  sort,
  emptyMessage = "Nothing here yet. Add a TMDB API key to populate this catalog.",
}: InfiniteGridProps) {
  const sentinel = useRef<HTMLDivElement | null>(null);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isError, refetch } =
    useInfiniteQuery({
      queryKey: ["catalog", kind, sort ?? "default"],
      queryFn: ({ pageParam }) => fetchPage(kind, pageParam, sort),
      initialPageParam: initialPage.page + 1,
      getNextPageParam: (last) => (last.hasMore ? last.page + 1 : undefined),
      initialData: { pages: [initialPage], pageParams: [initialPage.page] },
      staleTime: 5 * 60 * 1000,
    });

  // A page boundary can repeat an item when the upstream order shifts between
  // requests. The id is the only stable key, so dedupe on it.
  const items = useMemo(() => {
    const seen = new Set<string>();
    const flat: UnifiedMediaItem[] = [];
    for (const page of data?.pages ?? []) {
      for (const item of page.items) {
        const key = `${item.type}-${item.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        flat.push(item);
      }
    }
    return flat;
  }, [data]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "600px 0px" }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  return (
    <section className="space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="font-display text-3xl font-bold text-white">{title}</h1>
        {items.length > 0 ? (
          <p className="text-sm text-white/50">{items.length} titles loaded</p>
        ) : null}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-watched-border bg-watched-card/40 p-12 text-center">
          <p className="text-white/60">{emptyMessage}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
          {items.map((item, position) => (
            <PosterCard
              key={`${item.type}-${item.id}`}
              item={item}
              priority={position < 7}
            />
          ))}
        </div>
      )}

      <div ref={sentinel} aria-hidden className="h-1 w-full" />

      <div className="flex justify-center pt-2">
        {isError ? (
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-md border border-watched-red/50 px-4 py-2 text-sm text-white"
          >
            Loading failed — retry
          </button>
        ) : isFetchingNextPage ? (
          <p className="text-sm text-white/40">Loading more…</p>
        ) : hasNextPage ? (
          <button
            type="button"
            onClick={() => void fetchNextPage()}
            className="rounded-md border border-watched-border px-4 py-2 text-sm text-white/70 transition-colors hover:text-white"
          >
            Load more
          </button>
        ) : items.length > 0 ? (
          <p className="text-sm text-white/30">End of catalog</p>
        ) : null}
      </div>
    </section>
  );
}
