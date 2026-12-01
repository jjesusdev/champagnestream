import type { Metadata } from "next";
import { InfiniteGrid } from "@/components/media/infinite-grid";
import { getCatalogFeed } from "@/lib/server-catalog";

export const metadata: Metadata = {
  title: "Shows",
  description: "Browse TV shows ready to be watched",
};

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: { sort?: string };
}

export default async function ShowsPage({ searchParams }: PageProps) {
  const feed = await getCatalogFeed("shows", 1, searchParams.sort);

  return (
    <main className="px-4 pb-16 pt-8 md:px-6 lg:px-8">
      <InfiniteGrid
        kind="shows"
        title="TV Shows"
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
