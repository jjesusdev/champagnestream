import { z } from "zod";

export const StreamSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["debrid", "stremio", "torrent", "embed", "iptv", "direct"]),
  quality: z.enum(["4k", "1080p", "720p", "sd"]),
  languages: z.array(z.string()),
  subtitles: z.array(z.object({
    lang: z.string(),
    label: z.string(),
    // Relative paths are legal: the app serves demo/curated tracks from /public.
    url: z.string(),
    default: z.boolean(),
    format: z.enum(["vtt", "srt", "ass"]),
  })),
  url: z.string().url(),
  requiresAuth: z.boolean(),
  /** Headers the media element cannot set; served by the proxy route instead. */
  headers: z.record(z.string()).optional(),
  behaviorHints: z.object({
    notWebReady: z.boolean().optional(),
    bingeGroup: z.string().optional(),
  }).optional(),
});

export type StreamSource = z.infer<typeof StreamSourceSchema>;

export const StremioManifestSchema = z.object({
  id: z.string(),
  version: z.string(),
  name: z.string(),
  description: z.string(),
  types: z.array(z.enum(["movie", "series", "anime"])),
  catalogs: z.array(z.object({
    id: z.string(),
    type: z.enum(["movie", "series", "anime"]),
    name: z.string(),
    genres: z.array(z.string()).optional(),
  })).optional(),
  resources: z.array(z.enum(["stream", "meta", "catalog", "subtitles"])),
  idPrefixes: z.array(z.string()).optional(),
  contactEmail: z.string().optional(),
  behaviorHints: z.object({
    adult: z.boolean().optional(),
    p2p: z.boolean().optional(),
    configurationRequired: z.boolean().optional(),
    configurable: z.boolean().optional(),
  }).optional(),
});

export type StremioManifest = z.infer<typeof StremioManifestSchema>;

export const StremioMetaSchema = z.object({
  id: z.string(),
  type: z.enum(["movie", "series"]),
  name: z.string(),
  poster: z.string().optional(),
  posterShape: z.enum(["regular", "square"]).optional(),
  background: z.string().optional(),
  logo: z.string().optional(),
  description: z.string().optional(),
  releaseInfo: z.string().optional(),
  imdbRating: z.string().optional(),
  director: z.array(z.string()).optional(),
  cast: z.array(z.string()).optional(),
  genre: z.array(z.string()).optional(),
  videos: z.array(z.object({
    id: z.string(),
    title: z.string(),
    season: z.number().optional(),
    episode: z.number().optional(),
    released: z.string().optional(),
    overview: z.string().optional(),
    thumbnail: z.string().optional(),
  })).optional(),
});

export type StremioMeta = z.infer<typeof StremioMetaSchema>;

export const StremioStreamSchema = z.object({
  url: z.string().url(),
  title: z.string(),
  quality: z.string().optional(),
  behaviorHints: z.object({
    notWebReady: z.boolean().optional(),
    bingeGroup: z.string().optional(),
    filename: z.string().optional(),
    videoSize: z.number().optional(),
  }).optional(),
  subtitles: z.array(z.object({
    id: z.string(),
    url: z.string().url(),
    lang: z.string(),
    format: z.string().optional(),
  })).optional(),
});

export type StremioStream = z.infer<typeof StremioStreamSchema>;

export const DebridAccountSchema = z.object({
  id: z.string(),
  type: z.enum(["real-debrid", "alldebrid", "premiumize"]),
  token: z.string(),
  refreshToken: z.string().optional(),
  expiresAt: z.number().optional(),
  username: z.string().optional(),
  email: z.string().optional(),
  isActive: z.boolean(),
});

export type DebridAccount = z.infer<typeof DebridAccountSchema>;

export const TorrentInfoSchema = z.object({
  hash: z.string(),
  name: z.string(),
  size: z.number(),
  files: z.array(z.object({
    id: z.number(),
    path: z.string(),
    size: z.number(),
    selected: z.number(),
  })),
  progress: z.number(),
  status: z.enum(["waiting", "downloading", "compressing", "uploading", "downloaded", "error", "virus", "dead"]),
  added: z.string(),
  speed: z.number(),
  seeders: z.number(),
  downloadSpeed: z.number(),
  uploadSpeed: z.number(),
});

export type TorrentInfo = z.infer<typeof TorrentInfoSchema>;

export const EmbedSourceSchema = z.object({
  url: z.string().url(),
  type: z.enum(["vidhide", "embed.su", "streamtape", "vidoza", "filemoon", "voe", "doodstream", "streamwish", "unknown"]),
  referrer: z.string().optional(),
  headers: z.record(z.string()).optional(),
});

export type EmbedSource = z.infer<typeof EmbedSourceSchema>;

export const ResolvedStreamSchema = z.object({
  url: z.string().url(),
  type: z.enum(["hls", "dash", "mp4"]),
  quality: z.string().optional(),
  headers: z.record(z.string()).optional(),
  subtitles: z.array(z.object({
    lang: z.string(),
    url: z.string().url(),
    format: z.enum(["vtt", "srt", "ass"]),
  })).optional(),
  drm: z.object({
    type: z.enum(["widevine", "fairplay", "playready", "clearkey"]),
    licenseUrl: z.string().url(),
    certificateUrl: z.string().url().optional(),
  }).optional(),
});

export type ResolvedStream = z.infer<typeof ResolvedStreamSchema>;
export interface AddonSourceConfig {
  manifestUrl: string;
  name: string;
  priority: number;
}

export interface ResolverFailure {
  provider: string;
  message: string;
}

export interface ResolverResult {
  sources: StreamSource[];
  failures: ResolverFailure[];
}
