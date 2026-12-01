import {
  getMovieDetails,
  getSeasonDetails,
  getTVDetails,
  mapMovieToUnified,
  mapTVToUnified,
  type Episode,
  type UnifiedMediaDetail,
} from "@repo/catalog";
import { getAnimeDetail } from "./server-catalog";

export type MediaKind = "movie" | "tv" | "anime";

export function parseKind(value: string): MediaKind | null {
  return value === "movie" || value === "tv" || value === "anime" ? value : null;
}

export function toMediaTypeEnum(kind: MediaKind): "MOVIE" | "TV" | "ANIME" {
  return kind === "movie" ? "MOVIE" : kind === "tv" ? "TV" : "ANIME";
}

const hasTmdbKey = () => Boolean(process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY);

/**
 * Single entry point for detail data. Anime comes from AniList (no key needed),
 * everything else from TMDB. Returns null instead of throwing so pages can render
 * an honest empty state.
 */
export async function loadDetail(kind: MediaKind, id: string): Promise<UnifiedMediaDetail | null> {
  try {
    if (kind === "anime") return await getAnimeDetail(id);

    if (!hasTmdbKey()) return null;

    const numeric = Number.parseInt(id, 10);
    if (!Number.isFinite(numeric)) return null;

    return kind === "movie"
      ? mapMovieToUnified(await getMovieDetails(numeric))
      : mapTVToUnified(await getTVDetails(numeric));
  } catch (error) {
    console.error("[media] detail fetch failed:", error);
    return null;
  }
}

/**
 * TV episodes per season. Anime does not go through here — AniList ships
 * `streamingEpisodes` on the detail payload itself, so the page reads those
 * directly and no second round-trip is needed.
 */
export async function loadSeasonEpisodes(tvId: string, seasonNumber: number): Promise<Episode[]> {
  if (!hasTmdbKey()) return [];

  const numeric = Number.parseInt(tvId, 10);
  if (!Number.isFinite(numeric)) return [];

  try {
    const season = await getSeasonDetails(numeric, Math.max(0, seasonNumber));
    return season.episodes.map((episode) => ({
      id: episode.id,
      name: episode.name,
      overview: episode.overview ?? "",
      episodeNumber: episode.episode_number,
      seasonNumber: episode.season_number,
      airDate: episode.air_date ?? null,
      stillPath: episode.still_path ?? null,
      runtime: episode.runtime ?? null,
      voteAverage: episode.vote_average,
    }));
  } catch (error) {
    console.error("[media] season fetch failed:", error);
    return [];
  }
}
