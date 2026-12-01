import type { Metadata } from "next";
import { MediaGrid } from "@/components/media/media-grid";
import { getSearchResults } from "@/lib/server-catalog";

export const metadata: Metadata = {
  title: "Search",
  description: "Search movies and TV shows",
};

interface PageProps {
  searchParams: { q?: string; page?: string };
}

export default async function SearchPage({ searchParams }: PageProps) {
  const query = searchParams.q ?? "";
  const page = Number.parseInt(searchParams.page ?? "1", 10) || 1;
  const feed = await getSearchResults(query, page);

  return (
    <main className="px-4 pb-16 pt-8 md:px-6 lg:px-8">
      <form action="/search" className="mb-8 flex max-w-2xl gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Search movies and shows
        </label>
        <input
          id="q"
          name="q"
          type="search"
          defaultValue={query}
          placeholder="Search movies, shows, anime..."
          className="flex-1 rounded-lg border border-watched-border bg-watched-card px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-watched-red"
        />
        <button
          type="submit"
          className="rounded-lg bg-watched-red px-6 py-3 font-medium text-white transition-colors hover:bg-watched-red/90"
        >
          Search
        </button>
      </form>

      <MediaGrid
        title={query ? `Results for “${query}”` : "Search"}
        items={feed.items}
        emptyMessage={query ? "No results found." : "Type something to search the catalog."}
        page={feed.page}
        totalPages={feed.totalPages}
        basePath={query ? `/search?q=${encodeURIComponent(query)}` : undefined}
      />
    </main>
  );
}
