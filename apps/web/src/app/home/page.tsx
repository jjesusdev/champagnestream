import type { Metadata } from "next";
import { auth } from "@repo/auth";
import { prisma } from "@repo/db";
import { Hero } from "@/components/home/hero";
import { ContinueWatching, type ContinueWatchingItem } from "@/components/home/continue-watching";
import { MediaRow } from "@/components/media/media-row";
import { getHomeFeed } from "@/lib/server-catalog";
import { loadDetail } from "@/lib/media-detail";

export const metadata: Metadata = {
  title: "Home",
  description: "Movies, Shows, Anime, Live TV ready to be watched",
};

// The rail reads the session and the WatchHistory table, so this page is dynamic.
export const dynamic = "force-dynamic";

const TMDB_IMAGE = "https://image.tmdb.org/t/p";

function kindOf(mediaType: string): "movie" | "tv" | "anime" {
  return mediaType === "TV" ? "tv" : mediaType === "ANIME" ? "anime" : "movie";
}

/**
 * Reads real progress. Metadata is a second lookup per row; with no TMDB key the
 * detail is null and the card still renders with the stored progress and a
 * placeholder — the row is the user's history, not the catalog's marketing.
 */
async function getContinueWatching(userId: string): Promise<ContinueWatchingItem[]> {
  const rows = await prisma.watchHistory.findMany({
    where: { userId, completed: false, progress: { gt: 0.01 } },
    orderBy: { watchedAt: "desc" },
    take: 10,
    select: {
      mediaId: true,
      mediaType: true,
      progress: true,
      currentTime: true,
      duration: true,
      seasonNumber: true,
      episodeNumber: true,
    },
  });

  return Promise.all(
    rows.map(async (row) => {
      const kind = kindOf(row.mediaType);
      const detail = await loadDetail(kind, row.mediaId);

      const poster =
        detail?.posterUrl ?? (detail?.posterPath ? `${TMDB_IMAGE}/w342${detail.posterPath}` : null);
      const backdrop =
        detail?.backdropUrl ??
        (detail?.backdropPath ? `${TMDB_IMAGE}/w780${detail.backdropPath}` : poster);

      return {
        mediaId: row.mediaId,
        kind,
        title: detail?.title ?? `${kind === "tv" ? "Show" : kind === "anime" ? "Anime" : "Movie"} ${row.mediaId}`,
        poster,
        backdrop,
        progress: row.progress,
        currentTime: row.currentTime,
        duration: row.duration,
        seasonNumber: row.seasonNumber,
        episodeNumber: row.episodeNumber,
      } satisfies ContinueWatchingItem;
    })
  );
}

export default async function HomePage() {
  const [feed, session] = await Promise.all([getHomeFeed(), auth()]);
  const hero = feed.trendingMovies[0] ?? feed.trendingTV[0];
  const continueWatching = session?.user ? await getContinueWatching(session.user.id) : [];

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="space-y-8 px-4 pb-16 md:px-6 lg:px-8">
        <Hero
          title={hero?.title}
          description={hero?.overview}
          backdrop={hero?.backdropPath ?? undefined}
          mediaId={hero?.id}
          mediaType={hero?.type === "tv" ? "tv" : "movie"}
        />
        <ContinueWatching items={continueWatching} />
        <MediaRow title="Trending Movies" items={feed.trendingMovies} href="/movies" />
        <MediaRow title="Trending Shows" items={feed.trendingTV} href="/shows" />
        <MediaRow title="New Releases" items={feed.newReleases} href="/movies" />
        <MediaRow title="Top Rated Shows" items={feed.topRatedTV} href="/shows" />
      </div>
    </main>
  );
}
