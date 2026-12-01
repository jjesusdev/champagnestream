import { z } from "zod";

export const MediaTypeSchema = z.enum(["movie", "tv", "anime"]);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const TMDBMediaSchema = z.object({
  id: z.number(),
  title: z.string().optional(),
  name: z.string().optional(),
  original_title: z.string().optional(),
  original_name: z.string().optional(),
  overview: z.string(),
  poster_path: z.string().nullable(),
  backdrop_path: z.string().nullable(),
  release_date: z.string().optional(),
  first_air_date: z.string().optional(),
  vote_average: z.number(),
  vote_count: z.number(),
  genre_ids: z.array(z.number()),
  adult: z.boolean(),
  popularity: z.number(),
  media_type: z.enum(["movie", "tv"]).optional(),
  origin_country: z.array(z.string()).optional(),
});

export type TMDBMedia = z.infer<typeof TMDBMediaSchema>;

export const TMDBVideoSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  site: z.string(),
  type: z.string(),
  official: z.boolean(),
  published_at: z.string(),
  size: z.number().optional(),
});

export type TMDBVideo = z.infer<typeof TMDBVideoSchema>;

export const TMDBCastMemberSchema = z.object({
  id: z.number(),
  name: z.string(),
  character: z.string(),
  profile_path: z.string().nullable(),
  order: z.number().optional(),
});

export const TMDBCrewMemberSchema = z.object({
  id: z.number(),
  name: z.string(),
  job: z.string(),
  department: z.string(),
  profile_path: z.string().nullable(),
});

export const TMDBCreditsSchema = z.object({
  cast: z.array(TMDBCastMemberSchema),
  crew: z.array(TMDBCrewMemberSchema),
});

export type TMDBCredits = z.infer<typeof TMDBCreditsSchema>;

export const TMDBImageSchema = z.object({
  file_path: z.string(),
  width: z.number(),
  height: z.number(),
  iso_639_1: z.string().nullable().optional(),
});

export const TMDBImagesSchema = z.object({
  backdrops: z.array(TMDBImageSchema),
  posters: z.array(TMDBImageSchema),
});

export type TMDBImages = z.infer<typeof TMDBImagesSchema>;

export const TMDBMovieSchema = TMDBMediaSchema.extend({
  media_type: z.literal("movie").optional(),
  runtime: z.number().optional(),
  status: z.string().optional(),
  tagline: z.string().optional(),
  budget: z.number().optional(),
  revenue: z.number().optional(),
  homepage: z.string().optional(),
  imdb_id: z.string().optional(),
  belongs_to_collection: z.object({
    id: z.number(),
    name: z.string(),
    poster_path: z.string().nullable(),
    backdrop_path: z.string().nullable(),
  }).nullable().optional(),
  production_companies: z.array(z.object({
    id: z.number(),
    name: z.string(),
    logo_path: z.string().nullable(),
    origin_country: z.string(),
  })).optional(),
  production_countries: z.array(z.object({
    iso_3166_1: z.string(),
    name: z.string(),
  })).optional(),
  spoken_languages: z.array(z.object({
    english_name: z.string(),
    iso_639_1: z.string(),
    name: z.string(),
  })).optional(),
  videos: z.object({
    results: z.array(TMDBVideoSchema),
  }).optional(),
  credits: TMDBCreditsSchema.optional(),
  similar: z.object({
    results: z.array(TMDBMediaSchema),
  }).optional(),
  recommendations: z.object({
    results: z.array(TMDBMediaSchema),
  }).optional(),
  images: TMDBImagesSchema.optional(),
  watch_providers: z.object({
    results: z.record(z.object({
      link: z.string(),
      flatrate: z.array(z.object({
        logo_path: z.string(),
        provider_name: z.string(),
        display_priority: z.number(),
      })).optional(),
      rent: z.array(z.object({
        logo_path: z.string(),
        provider_name: z.string(),
        display_priority: z.number(),
      })).optional(),
      buy: z.array(z.object({
        logo_path: z.string(),
        provider_name: z.string(),
        display_priority: z.number(),
      })).optional(),
    })),
  }).optional(),
});

export type TMDBMovie = z.infer<typeof TMDBMovieSchema>;

export const TMDBTVSchema = TMDBMediaSchema.extend({
  media_type: z.literal("tv").optional(),
  number_of_seasons: z.number().optional(),
  number_of_episodes: z.number().optional(),
  seasons: z.array(z.object({
    air_date: z.string().nullable(),
    episode_count: z.number(),
    id: z.number(),
    name: z.string(),
    overview: z.string(),
    poster_path: z.string().nullable(),
    season_number: z.number(),
    vote_average: z.number(),
  })).optional(),
  last_air_date: z.string().nullable().optional(),
  next_episode_to_air: z.object({
    id: z.number(),
    name: z.string(),
    overview: z.string(),
    air_date: z.string(),
    episode_number: z.number(),
    season_number: z.number(),
    runtime: z.number().nullable(),
    still_path: z.string().nullable(),
    vote_average: z.number(),
    vote_count: z.number(),
  }).nullable().optional(),
  status: z.string().optional(),
  type: z.string().optional(),
  homepage: z.string().optional(),
  created_by: z.array(z.object({
    id: z.number(),
    name: z.string(),
    profile_path: z.string().nullable(),
  })).optional(),
  networks: z.array(z.object({
    id: z.number(),
    name: z.string(),
    logo_path: z.string().nullable(),
    origin_country: z.string(),
  })).optional(),
  episode_groups: z.array(z.object({
    id: z.string(),
    name: z.string(),
    order: z.number(),
    episode_count: z.number(),
    group_count: z.number(),
    network: z.object({
      id: z.number(),
      name: z.string(),
    }).nullable(),
  })).optional(),
  videos: z.object({
    results: z.array(TMDBVideoSchema),
  }).optional(),
  credits: TMDBCreditsSchema.optional(),
  similar: z.object({
    results: z.array(TMDBMediaSchema),
  }).optional(),
  recommendations: z.object({
    results: z.array(TMDBMediaSchema),
  }).optional(),
  images: TMDBImagesSchema.optional(),
  watch_providers: z.object({
    results: z.record(z.object({
      link: z.string(),
      flatrate: z.array(z.object({
        logo_path: z.string(),
        provider_name: z.string(),
        display_priority: z.number(),
      })).optional(),
    })),
  }).optional(),
});

export type TMDBTV = z.infer<typeof TMDBTVSchema>;

export const TMDBGenreSchema = z.object({
  id: z.number(),
  name: z.string(),
});
export type TMDBGenre = z.infer<typeof TMDBGenreSchema>;

export const TMDBPersonSchema = z.object({
  id: z.number(),
  name: z.string(),
  profile_path: z.string().nullable(),
  known_for_department: z.string(),
  popularity: z.number(),
});
export type TMDBPerson = z.infer<typeof TMDBPersonSchema>;

export const TMDBPaginatedResponseSchema = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.object({
    page: z.number(),
    results: z.array(itemSchema),
    total_pages: z.number(),
    total_results: z.number(),
  });

export type TMDBPaginatedResponse<T> = {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
};

export const TMDBEpisodeSchema = z.object({
  id: z.number(),
  name: z.string(),
  overview: z.string().optional(),
  episode_number: z.number(),
  season_number: z.number(),
  air_date: z.string().nullable().optional(),
  still_path: z.string().nullable().optional(),
  runtime: z.number().nullable().optional(),
  vote_average: z.number().optional(),
});

export const TMDBSeasonDetailsSchema = z.object({
  id: z.number(),
  name: z.string(),
  season_number: z.number(),
  overview: z.string().optional(),
  air_date: z.string().nullable().optional(),
  poster_path: z.string().nullable().optional(),
  episodes: z.array(TMDBEpisodeSchema),
});

export type TMDBEpisode = z.infer<typeof TMDBEpisodeSchema>;
export type TMDBSeasonDetails = z.infer<typeof TMDBSeasonDetailsSchema>;

/** Normalized episode across sources. TMDB fills stillPath, AniList fills stillUrl/url. */
export interface Episode {
  id: number;
  name: string;
  overview: string;
  episodeNumber: number;
  seasonNumber: number;
  airDate: string | null;
  stillPath: string | null;
  stillUrl?: string | null;
  runtime?: number | null;
  voteAverage?: number;
  url?: string;
}

export interface UnifiedMediaItem {
  id: string;
  type: MediaType;
  title: string;
  originalTitle?: string;
  overview: string;
  /** TMDB relative path, e.g. `/abc123.jpg`. Prefer [[posterUrl]] when present. */
  posterPath: string | null;
  /** TMDB relative path. Prefer [[backdropUrl]] when present. */
  backdropPath: string | null;
  /** Absolute image URL for non-TMDB sources (AniList CDN). */
  posterUrl?: string | null;
  /** Absolute image URL for non-TMDB sources. */
  backdropUrl?: string | null;
  releaseDate?: string;
  firstAirDate?: string;
  voteAverage: number;
  voteCount: number;
  genreIds: number[];
  adult: boolean;
  popularity: number;
  anilistId?: number;
  season?: number;
  episodeOffset?: number;
}

export interface UnifiedMediaDetail extends UnifiedMediaItem {
  runtime?: number;
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  seasons?: Season[];
  status?: string;
  tagline?: string;
  homepage?: string;
  imdbId?: string;
  externalIds?: Record<string, string>;
  credits?: {
    cast: Array<{ id: number; name: string; character: string; profilePath: string | null }>;
    crew: Array<{ id: number; name: string; job: string; department: string; profilePath: string | null }>;
  };
  videos?: TMDBVideo[];
  /** Populated per season for TV, or from AniList streamingEpisodes for anime. */
  episodes?: Episode[];
  images?: {
    backdrops: Array<{ filePath: string; width: number; height: number }>;
    posters: Array<{ filePath: string; width: number; height: number }>;
  };
  watchProviders?: Record<string, unknown>;
}

export interface Season {
  airDate: string | null;
  episodeCount: number;
  id: number;
  name: string;
  overview: string;
  posterPath: string | null;
  seasonNumber: number;
  voteAverage: number;
}

export interface StreamSource {
  id: string;
  name: string;
  type: "debrid" | "stremio" | "torrent" | "embed" | "iptv" | "direct";
  quality: "4k" | "1080p" | "720p" | "sd";
  languages: string[];
  subtitles: SubtitleTrack[];
  url: string;
  requiresAuth: boolean;
  behaviorHints?: {
    notWebReady?: boolean;
    bingeGroup?: string;
  };
}

export interface SubtitleTrack {
  lang: string;
  label: string;
  url: string;
  default: boolean;
  format: "vtt" | "srt" | "ass";
}

export interface AudioTrack {
  lang: string;
  label: string;
  url: string;
  default: boolean;
  codec?: string;
}
