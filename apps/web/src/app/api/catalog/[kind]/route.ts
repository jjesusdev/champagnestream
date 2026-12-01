import { NextResponse } from "next/server";
import { getAnimeFeed, getCatalogFeed, type CatalogFeed } from "@/lib/server-catalog";

/**
 * Paginated catalog feed for the infinite grid. The RSC page renders page 1 as a
 * seed; the client asks this route for 2..n instead of re-rendering the route.
 *
 *   GET /api/catalog/movies?page=2&sort=vote_average.desc
 *   GET /api/catalog/shows?page=1
 *   GET /api/catalog/anime?page=3&sort=score
 */

const KINDS = {
  movies: "movies",
  movie: "movies",
  shows: "shows",
  tv: "shows",
  anime: "anime",
} as const;

type Kind = (typeof KINDS)[keyof typeof KINDS];

function parseKind(value: string): Kind | null {
  return value in KINDS ? KINDS[value as keyof typeof KINDS] : null;
}

export async function GET(
  request: Request,
  { params }: { params: { kind: string } }
) {
  const kind = parseKind(params.kind);
  if (!kind) {
    return NextResponse.json(
      { error: "Unknown catalog kind", accepted: Object.keys(KINDS) },
      { status: 404 }
    );
  }

  const { searchParams } = new URL(request.url);
  const requested = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(requested) && requested > 0 ? requested : 1;
  const sort = searchParams.get("sort") ?? undefined;

  const feed: CatalogFeed =
    kind === "anime"
      ? await getAnimeFeed(page, sort ?? "trending")
      : await getCatalogFeed(kind, page, sort);

  return NextResponse.json(
    {
      items: feed.items,
      page: feed.page,
      totalPages: feed.totalPages,
      hasMore: feed.page < feed.totalPages && feed.items.length > 0,
    },
    {
      headers: {
        // Same cache window the RSC pages declare. The client keeps the pages in
        // react-query memory for the session, so this only matters on reload.
        "cache-control": "public, s-maxage=600, stale-while-revalidate=1800",
      },
    }
  );
}
