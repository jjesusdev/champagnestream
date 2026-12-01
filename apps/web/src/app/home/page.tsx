import type { Metadata } from "next";
import { Hero } from "@/components/home/hero";
import { ContinueWatching } from "@/components/home/continue-watching";
import { MediaRow } from "@/components/media/media-row";
import { getHomeFeed } from "@/lib/server-catalog";

export const metadata: Metadata = {
  title: "Home",
  description: "Movies, Shows, Anime, Live TV ready to be watched",
};

export const revalidate = 600;

export default async function HomePage() {
  const feed = await getHomeFeed();
  const hero = feed.trendingMovies[0] ?? feed.trendingTV[0];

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
        <ContinueWatching />
        <MediaRow title="Trending Movies" items={feed.trendingMovies} href="/movies" />
        <MediaRow title="Trending Shows" items={feed.trendingTV} href="/shows" />
        <MediaRow title="New Releases" items={feed.newReleases} href="/movies" />
        <MediaRow title="Top Rated Shows" items={feed.topRatedTV} href="/shows" />
      </div>
    </main>
  );
}
