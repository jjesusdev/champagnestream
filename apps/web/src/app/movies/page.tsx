import type { Metadata } from "next";
import { MediaGrid } from "@/components/media/media-grid";
import { getCatalogFeed } from "@/lib/server-catalog";

export const metadata: Metadata = {
  title: "Movies",
  description: "Browse movies ready to be watched",
};

export const revalidate = 600;

interface PageProps {
  searchParams: { page?: string; sort?: string };
}

export default async function MoviesPage({ searchParams }: PageProps) {
  const page = Number.parseInt(searchParams.page ?? "1", 10) || 1;
  const feed = await getCatalogFeed("movies", page, searchParams.sort);

  return (
    <main className="px-4 pb-16 pt-8 md:px-6 lg:px-8">
      <MediaGrid
        title="Movies"
        items={feed.items}
        page={feed.page}
        totalPages={feed.totalPages}
        basePath="/movies"
      />
    </main>
  );
}
