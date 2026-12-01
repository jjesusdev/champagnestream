import type { Metadata } from "next";
import { MediaGrid } from "@/components/media/media-grid";
import { getAnimeFeed } from "@/lib/server-catalog";

export const metadata: Metadata = {
  title: "Anime",
  description: "Browse anime ready to be watched",
};

// Reading searchParams makes this route dynamic. AniList responses are memoized
// in-process for 10 minutes inside @repo/catalog, so page views do not hammer it.
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { page?: string; sort?: string };
}

const SORTS = [
  { value: "trending", label: "Trending" },
  { value: "popular", label: "Popular" },
  { value: "score", label: "Top rated" },
  { value: "newest", label: "Newest" },
];

export default async function AnimePage({ searchParams }: PageProps) {
  const page = Number.parseInt(searchParams.page ?? "1", 10) || 1;
  const sort = searchParams.sort ?? "trending";
  const feed = await getAnimeFeed(page, sort);

  const basePath = sort === "trending" ? "/anime" : `/anime?sort=${sort}`;

  return (
    <main className="px-4 pb-16 pt-8 md:px-6 lg:px-8">
      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Sort anime">
        {SORTS.map((option) => {
          const href = option.value === "trending" ? "/anime" : `/anime?sort=${option.value}`;
          const active = option.value === sort;
          return (
            <a
              key={option.value}
              href={href}
              className={
                active
                  ? "rounded-full bg-watched-red px-4 py-1.5 text-sm font-medium text-white"
                  : "rounded-full border border-watched-border px-4 py-1.5 text-sm text-white/60 transition-colors hover:text-white"
              }
              aria-current={active ? "page" : undefined}
            >
              {option.label}
            </a>
          );
        })}
      </nav>

      <MediaGrid
        title="Anime"
        items={feed.items}
        emptyMessage="AniList returned nothing. Check the network or the rate limit."
        page={feed.page}
        totalPages={feed.totalPages}
        basePath={basePath}
      />
    </main>
  );
}
