import type { UnifiedMediaDetail, UnifiedMediaItem } from "@repo/catalog";
import {
  discoverMovies,
  discoverTV,
  getAnimeDetails,
  getAnimePage,
  getNowPlayingMovies,
  getTopRatedTV,
  getTrending,
  searchMulti,
  type AniListSort,
} from "@repo/catalog";

const hasTmdbKey = () => Boolean(process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY);

function toItem(media: {
  id: number;
  title?: string;
  name?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  vote_count: number;
  genre_ids: number[];
  adult: boolean;
  popularity: number;
}, type: "movie" | "tv" | "anime"): UnifiedMediaItem {
  return {
    id: String(media.id),
    type,
    title: media.title ?? media.name ?? "Unknown",
    overview: media.overview ?? "",
    posterPath: media.poster_path,
    backdropPath: media.backdrop_path,
    releaseDate: media.release_date,
    firstAirDate: media.first_air_date,
    voteAverage: media.vote_average,
    voteCount: media.vote_count,
    genreIds: media.genre_ids,
    adult: media.adult,
    popularity: media.popularity,
  };
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  if (!hasTmdbKey()) return fallback;
  try {
    return await fn();
  } catch (error) {
    console.error("[catalog] request failed:", error);
    return fallback;
  }
}

export interface HomeFeed {
  trendingMovies: UnifiedMediaItem[];
  trendingTV: UnifiedMediaItem[];
  newReleases: UnifiedMediaItem[];
  topRatedTV: UnifiedMediaItem[];
}

export async function getHomeFeed(): Promise<HomeFeed> {
  const [trendingMovies, trendingTV, newReleases, topRatedTV] = await Promise.all([
    safe(() => getTrending("movie", "week"), []),
    safe(() => getTrending("tv", "week"), []),
    safe(async () => (await getNowPlayingMovies(1)).results.map((m) => toItem(m, "movie")), []),
    safe(async () => (await getTopRatedTV(1)).results.map((m) => toItem(m, "tv")), []),
  ]);

  return { trendingMovies, trendingTV, newReleases, topRatedTV };
}

export interface CatalogFeed {
  items: UnifiedMediaItem[];
  page: number;
  totalPages: number;
}

export async function getCatalogFeed(
  kind: "movies" | "shows" | "anime",
  page = 1,
  sortBy?: string
): Promise<CatalogFeed> {
  const empty: CatalogFeed = { items: [], page, totalPages: 1 };

  if (kind === "movies") {
    return safe(async () => {
      const data = await discoverMovies({ page, sortBy });
      return {
        items: data.results.map((m) => toItem(m, "movie")),
        page: data.page,
        totalPages: data.total_pages,
      };
    }, empty);
  }

  if (kind === "shows") {
    return safe(async () => {
      const data = await discoverTV({ page, sortBy });
      return {
        items: data.results.map((m) => toItem(m, "tv")),
        page: data.page,
        totalPages: data.total_pages,
      };
    }, empty);
  }

  // Anime is AniList-native. See getAnimeFeed(); this branch is only reached when
  // a caller explicitly asks for the TMDB animation fallback.
  return safe(async () => {
    const data = await discoverTV({ page, sortBy, withGenres: "16" });
    return {
      items: data.results.map((m) => toItem(m, "anime")),
      page: data.page,
      totalPages: data.total_pages,
    };
  }, empty);
}

const ANIME_SORT_KEYS: Record<string, AniListSort> = {
  trending: "trending",
  popular: "popular",
  score: "score",
  newest: "newest",
};

/**
 * AniList needs no key, so this path works out of the box. If AniList is down or
 * rate-limits, fall back to TMDB's animation genre rather than showing nothing.
 */
export async function getAnimeFeed(page = 1, sort = "trending"): Promise<CatalogFeed> {
  const sortKey = ANIME_SORT_KEYS[sort] ?? "trending";

  try {
    const result = await getAnimePage({ page, perPage: 24, sort: sortKey });
    return { items: result.items, page: result.page, totalPages: result.totalPages };
  } catch (error) {
    console.error("[catalog] AniList failed, falling back to TMDB genre 16:", error);
    return getCatalogFeed("anime", page);
  }
}

export async function getAnimeDetail(id: string): Promise<UnifiedMediaDetail | null> {
  const numeric = Number.parseInt(id.replace(/^anilist-/, ""), 10);
  if (!Number.isFinite(numeric)) return null;
  try {
    return await getAnimeDetails(numeric);
  } catch (error) {
    console.error("[catalog] AniList detail failed:", error);
    return null;
  }
}

export async function getSearchResults(query: string, page = 1): Promise<CatalogFeed> {
  const empty: CatalogFeed = { items: [], page, totalPages: 1 };
  if (!query.trim()) return empty;

  return safe(async () => {
    const data = await searchMulti(query, page);
    const items = data.results
      .filter((m) => m.media_type === "movie" || m.media_type === "tv")
      .map((m) => toItem(m, m.media_type === "tv" ? "tv" : "movie"));
    return { items, page: data.page, totalPages: data.total_pages };
  }, empty);
}
