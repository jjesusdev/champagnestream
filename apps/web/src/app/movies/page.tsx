import type { Metadata } from "next";
import { InfiniteGrid } from "@/components/media/infinite-grid";
import { getCatalogFeed } from "@/lib/server-catalog";

export const metadata: Metadata = {
  title: "Movies",
  description: "Browse movies ready to be watched",
};

// The first page is rendered here so the grid paints with content; later pages
// come from /api/catalog/movies as the user scrolls.
export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { sort?: string };
}

export default async function MoviesPage({ searchParams }: PageProps) {
  const feed = await getCatalogFeed("movies", 1, searchParams.sort);

  return (
    <main className="px-4 pb-16 pt-8 md:px-6 lg:px-8">
      <InfiniteGrid
        kind="movies"
        title="Movies"
        sort={searchParams.sort}
        initialPage={{
          items: feed.items,
          page: feed.page,
          totalPages: feed.totalPages,
          hasMore: feed.page < feed.totalPages && feed.items.length > 0,
        }}
      />
    </main>
  );
}
