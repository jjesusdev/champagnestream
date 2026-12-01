// language: TypeScript, file: packages/catalog/src/anilist.ts, target: server (Next.js RSC)
// AniList GraphQL client. No API key. Rate limit: 90 req/min — cache at the page level.

import type { Episode, UnifiedMediaDetail, UnifiedMediaItem } from "./types";

const ANILIST_API_URL = "https://graphql.anilist.co";

/**
 * AniList `MediaFormat` codes observed upstream (see brain/06-Reference/Upstream-watched-cx.md).
 * Kept as a lookup so the mapper never invents a parallel enum.
 */
export const ANILIST_FORMATS = {
  0: "TV",
  1: "Movie",
  2: "OVA",
  3: "Special",
  4: "ONA",
  5: "Music",
  6: "Other",
} as const;

export const ANILIST_SORTS = {
  trending: "TRENDING_DESC",
  popular: "POPULARITY_DESC",
  score: "SCORE_DESC",
  newest: "START_DATE_DESC",
} as const;

export type AniListSort = keyof typeof ANILIST_SORTS;

export interface AniListTitle {
  romaji: string;
  english: string | null;
  native: string | null;
}

export interface AniListMedia {
  id: number;
  idMal: number | null;
  title: AniListTitle;
  description: string | null;
  format: string | null;
  status: string | null;
  episodes: number | null;
  duration: number | null;
  season: string | null;
  seasonYear: number | null;
  genres: string[];
  averageScore: number | null;
  popularity: number;
  coverImage: { extraLarge: string | null; large: string | null; medium: string | null; color: string | null } | null;
  bannerImage: string | null;
  startDate: { year: number | null; month: number | null; day: number | null } | null;
  endDate: { year: number | null; month: number | null; day: number | null } | null;
  studios: { nodes: Array<{ name: string }> } | null;
  trailer: { id: string; site: string } | null;
  /** Detail query only. AniList carries no per-episode numbers, only titles. */
  streamingEpisodes?: Array<{ title: string; thumbnail: string | null; url: string | null; site: string }> | null;
}

export interface AniListPage {
  items: UnifiedMediaItem[];
  page: number;
  totalPages: number;
  total: number;
}

const MEDIA_FIELDS = `
  id
  idMal
  title { romaji english native }
  description(asHtml: false)
  format
  status
  episodes
  duration
  season
  seasonYear
  genres
  averageScore
  popularity
  coverImage { extraLarge large medium color }
  bannerImage
  startDate { year month day }
  endDate { year month day }
  studios(isMain: true) { nodes { name } }
  trailer { id site }
`;

const LIST_QUERY = `
  query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total currentPage lastPage hasNextPage }
      media(type: ANIME, sort: $sort, search: $search, isAdult: false) {
        ${MEDIA_FIELDS}
      }
    }
  }
`;

const DETAIL_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${MEDIA_FIELDS}
      streamingEpisodes { title thumbnail url site }
      relations {
        edges {
          relationType
          node { id title { romaji english } format }
        }
      }
    }
  }
`;

/**
 * In-process TTL cache. AniList allows 90 req/min and cannot be cached by the
 * Next data cache (POST + body), so the memo lives here. Redis takes over in
 * Sprint 5 when the worker exists.
 */
const responseCache = new Map<string, { at: number; data: unknown }>();
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;

async function anilistRequest<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const cacheKey = JSON.stringify({ query: query.replace(/\s+/g, " ").trim(), variables });
  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.data as T;
  }

  const response = await fetch(ANILIST_API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
    // POST bodies are not stored by the Next data cache. Cache lives on the page
    // (`export const revalidate = ...`), which is what we actually want.
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`AniList API ${response.status} ${response.statusText}`);
  }

  const payload = (await response.json()) as { data?: T; errors?: Array<{ message: string }> };
  if (payload.errors?.length) {
    throw new Error(`AniList GraphQL: ${payload.errors.map((e) => e.message).join("; ")}`);
  }
  if (!payload.data) throw new Error("AniList GraphQL: empty data");

  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldest = responseCache.keys().next();
    if (!oldest.done) responseCache.delete(oldest.value);
  }
  responseCache.set(cacheKey, { at: Date.now(), data: payload.data });

  return payload.data;
}

/** AniList descriptions arrive as HTML fragments; the UI renders plain text. */
function stripHtml(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#039;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function toIsoDate(date: { year: number | null; month: number | null; day: number | null } | null): string | undefined {
  if (!date?.year) return undefined;
  const month = String(date.month ?? 1).padStart(2, "0");
  const day = String(date.day ?? 1).padStart(2, "0");
  return `${date.year}-${month}-${day}`;
}

function posterUrl(media: AniListMedia): string | null {
  return media.coverImage?.extraLarge ?? media.coverImage?.large ?? media.coverImage?.medium ?? null;
}

export function mapAniListToUnified(media: AniListMedia): UnifiedMediaItem {
  return {
    id: `anilist-${media.id}`,
    type: "anime",
    title: media.title.english ?? media.title.romaji,
    originalTitle: media.title.native ?? media.title.romaji,
    overview: stripHtml(media.description),
    posterPath: null,
    backdropPath: null,
    // Absolute URLs — AniList serves from its own CDN, not image.tmdb.org.
    posterUrl: posterUrl(media),
    backdropUrl: media.bannerImage,
    releaseDate: toIsoDate(media.startDate),
    firstAirDate: toIsoDate(media.startDate),
    voteAverage: media.averageScore ? media.averageScore / 10 : 0,
    voteCount: media.popularity,
    genreIds: [],
    adult: false,
    popularity: media.popularity,
    anilistId: media.id,
  };
}

export async function getAnimePage(options: {
  page?: number;
  perPage?: number;
  sort?: AniListSort;
  search?: string;
} = {}): Promise<AniListPage> {
  const { page = 1, perPage = 24, sort = "trending", search } = options;

  const data = await anilistRequest<{
    Page: {
      pageInfo: { total: number; currentPage: number; lastPage: number; hasNextPage: boolean };
      media: AniListMedia[];
    };
  }>(LIST_QUERY, {
    page,
    perPage,
    sort: [ANILIST_SORTS[sort]],
    search: search?.trim() ? search.trim() : undefined,
  });

  return {
    items: data.Page.media.map(mapAniListToUnified),
    page: data.Page.pageInfo.currentPage,
    totalPages: data.Page.pageInfo.lastPage,
    total: data.Page.pageInfo.total,
  };
}

/**
 * AniList exposes streaming links as a flat list with human titles like
 * "Episode 12 - The Woman Called Yuki". There is no episode number field, so it
 * is parsed from the title and falls back to the list position. Titles are
 * stripped of the "Episode N - " prefix because the UI renders the number itself.
 */
function mapStreamingEpisodes(media: AniListMedia): Episode[] | undefined {
  const raw = media.streamingEpisodes;
  if (!raw || raw.length === 0) return undefined;

  return raw.map((entry, index) => {
    const numbered = /episode\s*(\d+)/i.exec(entry.title);
    const anyNumber = /(\d+)/.exec(entry.title);
    const parsed = numbered?.[1] ?? anyNumber?.[1];
    const episodeNumber = parsed ? Number.parseInt(parsed, 10) : index + 1;

    const stripped = entry.title
      .replace(/^episode\s*\d+\s*[-–—:]\s*/i, "")
      .replace(/^episode\s*\d+\s*/i, "")
      .trim();

    return {
      id: index + 1,
      name: stripped || entry.title,
      overview: "",
      episodeNumber: Number.isFinite(episodeNumber) ? episodeNumber : index + 1,
      seasonNumber: 1,
      airDate: null,
      stillPath: null,
      stillUrl: entry.thumbnail,
      url: entry.url ?? undefined,
    };
  });
}

export async function getAnimeDetails(anilistId: number): Promise<UnifiedMediaDetail | null> {
  const data = await anilistRequest<{ Media: AniListMedia & { relations?: unknown } | null }>(
    DETAIL_QUERY,
    { id: anilistId }
  );

  const media = data.Media;
  if (!media) return null;

  const base = mapAniListToUnified(media);

  return {
    ...base,
    runtime: media.duration ?? undefined,
    numberOfEpisodes: media.episodes ?? undefined,
    status: media.status ?? undefined,
    episodes: mapStreamingEpisodes(media),
    tagline: media.season && media.seasonYear ? `${media.season} ${media.seasonYear}` : undefined,
    credits: media.studios?.nodes?.length
      ? { cast: [], crew: media.studios.nodes.map((node, index) => ({
          id: index,
          name: node.name,
          job: "Studio",
          department: "Production",
          profilePath: null,
        })) }
      : undefined,
    videos: media.trailer
      ? [{
          id: media.trailer.id,
          key: media.trailer.id,
          name: "Trailer",
          site: media.trailer.site,
          type: "Trailer",
          official: true,
          published_at: "",
        }]
      : undefined,
  };
}

export async function searchAnime(query: string, page = 1, perPage = 24): Promise<AniListPage> {
  if (!query.trim()) return { items: [], page, totalPages: 1, total: 0 };
  return getAnimePage({ page, perPage, search: query, sort: "popular" });
}
