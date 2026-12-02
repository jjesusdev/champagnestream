import { z } from "zod";
import {
  TMDBGenreSchema,
  TMDBImagesSchema,
  TMDBMediaSchema,
  TMDBMovieSchema,
  TMDBPaginatedResponseSchema,
  TMDBPersonSchema,
  TMDBTVSchema,
  TMDBVideoSchema,
  TMDBSeasonDetailsSchema,
} from "./types";
import type {
  Season,
  TMDBGenre,
  TMDBImages,
  TMDBMedia,
  TMDBMovie,
  TMDBPaginatedResponse,
  TMDBPerson,
  TMDBSeasonDetails,
  TMDBTV,
  TMDBVideo,
  UnifiedMediaDetail,
  UnifiedMediaItem,
} from "./types";
import { getCached, setCache, deleteCache, TMDB_CACHE_KEYS } from "./cache";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";
const TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p";

const TMDB_API_KEY = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;

if (!TMDB_API_KEY) {
  console.warn("[TMDB] API key not configured. Set TMDB_API_KEY environment variable.");
}

const headers = {
  accept: "application/json",
  Authorization: `Bearer ${TMDB_API_KEY}`,
} as const;

/** Next.js extends RequestInit with `next` for cache control; keep it out of the DOM lib surface. */
type CachedRequestInit = RequestInit & {
  next?: { revalidate: number; tags?: string[] };
};

export class TMDBError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: unknown
  ) {
    super(message);
    this.name = "TMDBError";
  }
}

async function fetchTMDB<T>(endpoint: string, schema: z.ZodSchema<T>, cacheKey?: string): Promise<T> {
  // Try cache first
  if (cacheKey) {
    const cached = await getCached<T>(cacheKey);
    if (cached) return cached;
  }

  const url = `${TMDB_BASE_URL}${endpoint}`;
  const init: CachedRequestInit = { headers, next: { revalidate: 3600 } };
  const response = await fetch(url, init);

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new TMDBError(`TMDB API error: ${response.statusText}`, response.status, data);
  }

  const data = await response.json();
  const result = schema.safeParse(data);

  if (!result.success) {
    console.error("[TMDB] Validation error:", result.error);
    throw new TMDBError("Invalid response format", 500, data);
  }

  // Cache the result
  if (cacheKey) {
    await setCache(cacheKey, result.data);
  }

  return result.data;
}

export function getImageUrl(path: string | null, size: "w185" | "w342" | "w500" | "w780" | "w1280" | "original" = "w500"): string {
  if (!path) return "/placeholder.png";
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}

export function getVideoUrl(key: string): string {
  return `https://www.youtube.com/watch?v=${key}`;
}

function mapTMDBToUnified(media: TMDBMovie | TMDBTV, type: "movie" | "tv" | "anime"): UnifiedMediaItem {
  const title = "title" in media ? media.title : media.name;
  const originalTitle = "original_title" in media ? media.original_title : media.original_name;
  const releaseDate = "release_date" in media ? media.release_date : media.first_air_date;

  return {
    id: media.id.toString(),
    type,
    title: title || "Unknown",
    originalTitle,
    overview: media.overview || "",
    posterPath: media.poster_path,
    backdropPath: media.backdrop_path,
    releaseDate: releaseDate || undefined,
    firstAirDate: releaseDate || undefined,
    voteAverage: media.vote_average,
    voteCount: media.vote_count,
    genreIds: media.genre_ids,
    adult: media.adult,
    popularity: media.popularity,
  };
}

export async function getTrending(mediaType: "movie" | "tv" = "movie", timeWindow: "day" | "week" = "week"): Promise<UnifiedMediaItem[]> {
  const cacheKey = TMDB_CACHE_KEYS.trending(mediaType, timeWindow);
  const data = await fetchTMDB(
    `/trending/${mediaType}/${timeWindow}?language=en-US`,
    TMDBPaginatedResponseSchema(TMDBMediaSchema),
    cacheKey
  );
  return data.results.map((m) => mapTMDBToUnified(m, mediaType === "movie" ? "movie" : "tv"));
}

export async function getPopularMovies(page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/movie/popular?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema),
    TMDB_CACHE_KEYS.popular("movie", page)
  );
}

export async function getPopularTV(page = 1): Promise<TMDBPaginatedResponse<TMDBTV>> {
  return fetchTMDB(
    `/tv/popular?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBTVSchema),
    TMDB_CACHE_KEYS.popular("tv", page)
  );
}

export async function getTopRatedMovies(page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/movie/top_rated?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema),
    TMDB_CACHE_KEYS.topRated("movie", page)
  );
}

export async function getTopRatedTV(page = 1): Promise<TMDBPaginatedResponse<TMDBTV>> {
  return fetchTMDB(
    `/tv/top_rated?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBTVSchema),
    TMDB_CACHE_KEYS.topRated("tv", page)
  );
}

export async function getUpcomingMovies(page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/movie/upcoming?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema)
  );
}

export async function getNowPlayingMovies(page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/movie/now_playing?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema)
  );
}

export async function getMovieDetails(movieId: number): Promise<TMDBMovie> {
  return fetchTMDB(
    `/movie/${movieId}?language=en-US&append_to_response=credits,videos,images,similar,recommendations,watch/providers,external_ids`,
    TMDBMovieSchema,
    TMDB_CACHE_KEYS.details("movie", movieId)
  );
}

export async function getTVDetails(tvId: number): Promise<TMDBTV> {
  return fetchTMDB(
    `/tv/${tvId}?language=en-US&append_to_response=credits,videos,images,similar,recommendations,watch/providers,external_ids,content_ratings`,
    TMDBTVSchema,
    TMDB_CACHE_KEYS.details("tv", tvId)
  );
}

export async function getSeasonDetails(tvId: number, seasonNumber: number): Promise<TMDBSeasonDetails> {
  return fetchTMDB(`/tv/${tvId}/season/${seasonNumber}?language=en-US`, TMDBSeasonDetailsSchema);
}

export async function getMovieCredits(movieId: number): Promise<{ cast: TMDBPerson[]; crew: TMDBPerson[] }> {
  return fetchTMDB(
    `/movie/${movieId}/credits?language=en-US`,
    z.object({ cast: z.array(TMDBPersonSchema), crew: z.array(TMDBPersonSchema) }),
    TMDB_CACHE_KEYS.credits("movie", movieId)
  );
}

export async function getTVCredits(tvId: number): Promise<{ cast: TMDBPerson[]; crew: TMDBPerson[] }> {
  return fetchTMDB(
    `/tv/${tvId}/credits?language=en-US`,
    z.object({ cast: z.array(TMDBPersonSchema), crew: z.array(TMDBPersonSchema) }),
    TMDB_CACHE_KEYS.credits("tv", tvId)
  );
}

export async function getMovieVideos(movieId: number): Promise<TMDBVideo[]> {
  const data = await fetchTMDB(
    `/movie/${movieId}/videos?language=en-US`,
    z.object({ results: z.array(TMDBVideoSchema) }),
    TMDB_CACHE_KEYS.videos("movie", movieId)
  );
  return data.results;
}

export async function getTVVideos(tvId: number): Promise<TMDBVideo[]> {
  const data = await fetchTMDB(
    `/tv/${tvId}/videos?language=en-US`,
    z.object({ results: z.array(TMDBVideoSchema) }),
    TMDB_CACHE_KEYS.videos("tv", tvId)
  );
  return data.results;
}

export async function getMovieImages(movieId: number): Promise<TMDBImages> {
  return fetchTMDB(`/movie/${movieId}/images?include_image_language=en,null`, TMDBImagesSchema, TMDB_CACHE_KEYS.images("movie", movieId));
}

export async function getTVImages(tvId: number): Promise<TMDBImages> {
  return fetchTMDB(`/tv/${tvId}/images?include_image_language=en,null`, TMDBImagesSchema, TMDB_CACHE_KEYS.images("tv", tvId));
}

export async function getMovieRecommendations(movieId: number, page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/movie/${movieId}/recommendations?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema),
    TMDB_CACHE_KEYS.recommendations("movie", movieId, page)
  );
}

export async function getTVRecommendations(tvId: number, page = 1): Promise<TMDBPaginatedResponse<TMDBTV>> {
  return fetchTMDB(
    `/tv/${tvId}/recommendations?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBTVSchema),
    TMDB_CACHE_KEYS.recommendations("tv", tvId, page)
  );
}

export async function getSimilarMovies(movieId: number, page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/movie/${movieId}/similar?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema),
    TMDB_CACHE_KEYS.similar("movie", movieId, page)
  );
}

export async function getSimilarTV(tvId: number, page = 1): Promise<TMDBPaginatedResponse<TMDBTV>> {
  return fetchTMDB(
    `/tv/${tvId}/similar?language=en-US&page=${page}`,
    TMDBPaginatedResponseSchema(TMDBTVSchema),
    TMDB_CACHE_KEYS.similar("tv", tvId, page)
  );
}

export async function getMovieWatchProviders(movieId: number): Promise<Record<string, unknown>> {
  const data = await fetchTMDB(
    `/movie/${movieId}/watch/providers`,
    z.object({ results: z.record(z.unknown()) }),
    TMDB_CACHE_KEYS.watchProviders("movie", movieId)
  );
  return data.results;
}

export async function getTVWatchProviders(tvId: number): Promise<Record<string, unknown>> {
  const data = await fetchTMDB(
    `/tv/${tvId}/watch/providers`,
    z.object({ results: z.record(z.unknown()) }),
    TMDB_CACHE_KEYS.watchProviders("tv", tvId)
  );
  return data.results;
}

export async function searchMulti(query: string, page = 1): Promise<TMDBPaginatedResponse<TMDBMedia>> {
  return fetchTMDB(
    `/search/multi?query=${encodeURIComponent(query)}&language=en-US&page=${page}&include_adult=false`,
    TMDBPaginatedResponseSchema(TMDBMediaSchema),
    TMDB_CACHE_KEYS.search(query, page)
  );
}

export async function searchMovies(query: string, page = 1): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  return fetchTMDB(
    `/search/movie?query=${encodeURIComponent(query)}&language=en-US&page=${page}&include_adult=false`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema),
    TMDB_CACHE_KEYS.search(query, page)
  );
}

export async function searchTV(query: string, page = 1): Promise<TMDBPaginatedResponse<TMDBTV>> {
  return fetchTMDB(
    `/search/tv?query=${encodeURIComponent(query)}&language=en-US&page=${page}&include_adult=false`,
    TMDBPaginatedResponseSchema(TMDBTVSchema),
    TMDB_CACHE_KEYS.search(query, page)
  );
}

export async function searchPeople(query: string, page = 1): Promise<TMDBPaginatedResponse<TMDBPerson>> {
  return fetchTMDB(
    `/search/person?query=${encodeURIComponent(query)}&language=en-US&page=${page}&include_adult=false`,
    TMDBPaginatedResponseSchema(TMDBPersonSchema),
    TMDB_CACHE_KEYS.search(query, page)
  );
}

export async function getMovieGenres(): Promise<TMDBGenre[]> {
  const data = await fetchTMDB(
    `/genre/movie/list?language=en-US`,
    z.object({ genres: z.array(TMDBGenreSchema) }),
    TMDB_CACHE_KEYS.genres("movie")
  );
  return data.genres;
}

export async function getTVGenres(): Promise<TMDBGenre[]> {
  const data = await fetchTMDB(
    `/genre/tv/list?language=en-US`,
    z.object({ genres: z.array(TMDBGenreSchema) }),
    TMDB_CACHE_KEYS.genres("tv")
  );
  return data.genres;
}

export async function discoverMovies(params: {
  page?: number;
  sortBy?: string;
  withGenres?: string;
  withKeywords?: string;
  year?: number;
  primaryReleaseYear?: number;
  "vote_average.gte"?: number;
  "vote_count.gte"?: number;
  withWatchProviders?: string;
  watchRegion?: string;
} = {}): Promise<TMDBPaginatedResponse<TMDBMovie>> {
  const searchParams = new URLSearchParams({
    language: "en-US",
    sort_by: params.sortBy || "popularity.desc",
    page: String(params.page || 1),
    include_adult: "false",
    include_video: "false",
  });

  if (params.withGenres) searchParams.set("with_genres", params.withGenres);
  if (params.withKeywords) searchParams.set("with_keywords", params.withKeywords);
  if (params.year) searchParams.set("year", String(params.year));
  if (params.primaryReleaseYear) searchParams.set("primary_release_year", String(params.primaryReleaseYear));
  if (params["vote_average.gte"]) searchParams.set("vote_average.gte", String(params["vote_average.gte"]));
  if (params["vote_count.gte"]) searchParams.set("vote_count.gte", String(params["vote_count.gte"]));
  if (params.withWatchProviders) searchParams.set("with_watch_providers", params.withWatchProviders);
  if (params.watchRegion) searchParams.set("watch_region", params.watchRegion);

  return fetchTMDB(
    `/discover/movie?${searchParams.toString()}`,
    TMDBPaginatedResponseSchema(TMDBMovieSchema),
    TMDB_CACHE_KEYS.discover("movie", Object.fromEntries(searchParams))
  );
}

export async function discoverTV(params: {
  page?: number;
  sortBy?: string;
  withGenres?: string;
  withKeywords?: string;
  year?: number;
  firstAirDateYear?: number;
  "vote_average.gte"?: number;
  "vote_count.gte"?: number;
  withNetworks?: string;
  withWatchProviders?: string;
  watchRegion?: string;
} = {}): Promise<TMDBPaginatedResponse<TMDBTV>> {
  const searchParams = new URLSearchParams({
    language: "en-US",
    sort_by: params.sortBy || "popularity.desc",
    page: String(params.page || 1),
    include_adult: "false",
  });

  if (params.withGenres) searchParams.set("with_genres", params.withGenres);
  if (params.withKeywords) searchParams.set("with_keywords", params.withKeywords);
  if (params.year) searchParams.set("year", String(params.year));
  if (params.firstAirDateYear) searchParams.set("first_air_date_year", String(params.firstAirDateYear));
  if (params["vote_average.gte"]) searchParams.set("vote_average.gte", String(params["vote_average.gte"]));
  if (params["vote_count.gte"]) searchParams.set("vote_count.gte", String(params["vote_count.gte"]));
  if (params.withNetworks) searchParams.set("with_networks", params.withNetworks);
  if (params.withWatchProviders) searchParams.set("with_watch_providers", params.withWatchProviders);
  if (params.watchRegion) searchParams.set("watch_region", params.watchRegion);

  return fetchTMDB(
    `/discover/tv?${searchParams.toString()}`,
    TMDBPaginatedResponseSchema(TMDBTVSchema),
    TMDB_CACHE_KEYS.discover("tv", Object.fromEntries(searchParams))
  );
}

export async function getPersonDetails(personId: number): Promise<TMDBPerson & { combined_credits: { cast: TMDBMedia[]; crew: TMDBMedia[] } }> {
  return fetchTMDB(
    `/person/${personId}?language=en-US&append_to_response=combined_credits`,
    TMDBPersonSchema.extend({
      combined_credits: z.object({
        cast: z.array(TMDBMediaSchema),
        crew: z.array(TMDBMediaSchema),
      }),
    }),
    TMDB_CACHE_KEYS.personDetails(personId)
  );
}

export function mapMovieToUnified(movie: TMDBMovie): UnifiedMediaDetail {
  const base = mapTMDBToUnified(movie, "movie");
  return {
    ...base,
    runtime: movie.runtime,
    status: movie.status,
    tagline: movie.tagline,
    homepage: movie.homepage,
    imdbId: movie.imdb_id,
    seasons: undefined,
    credits: movie.credits ? {
      cast: movie.credits.cast.map((c) => ({
        id: c.id,
        name: c.name,
        character: c.character,
        profilePath: c.profile_path,
      })),
      crew: movie.credits.crew.map((c) => ({
        id: c.id,
        name: c.name,
        job: c.job,
        department: c.department,
        profilePath: c.profile_path,
      })),
    } : undefined,
    videos: movie.videos?.results,
    images: movie.images ? {
      backdrops: movie.images.backdrops.map((b) => ({ filePath: b.file_path, width: b.width, height: b.height })),
      posters: movie.images.posters.map((p) => ({ filePath: p.file_path, width: p.width, height: p.height })),
    } : undefined,
    watchProviders: movie.watch_providers?.results,
  };
}

export function mapTVToUnified(tv: TMDBTV): UnifiedMediaDetail {
  const base = mapTMDBToUnified(tv, "tv");
  return {
    ...base,
    numberOfSeasons: tv.number_of_seasons,
    numberOfEpisodes: tv.number_of_episodes,
    seasons: tv.seasons?.map((s): Season => ({
      airDate: s.air_date,
      episodeCount: s.episode_count,
      id: s.id,
      name: s.name,
      overview: s.overview,
      posterPath: s.poster_path,
      seasonNumber: s.season_number,
      voteAverage: s.vote_average,
    })),
    status: tv.status,
    homepage: tv.homepage,
    credits: tv.credits ? {
      cast: tv.credits.cast.map((c) => ({
        id: c.id,
        name: c.name,
        character: c.character,
        profilePath: c.profile_path,
      })),
      crew: tv.credits.crew.map((c) => ({
        id: c.id,
        name: c.name,
        job: c.job,
        department: c.department,
        profilePath: c.profile_path,
      })),
    } : undefined,
    videos: tv.videos?.results,
    images: tv.images ? {
      backdrops: tv.images.backdrops.map((b) => ({ filePath: b.file_path, width: b.width, height: b.height })),
      posters: tv.images.posters.map((p) => ({ filePath: p.file_path, width: p.width, height: p.height })),
    } : undefined,
    watchProviders: tv.watch_providers?.results,
  };
}
