// language: TypeScript, file: packages/sources/src/stremio.ts
// Stremio addon protocol: `manifest.json` + `/stream/{type}/{id}.json`.
// Docs: https://github.com/Stremio/stremio-addon-sdk/tree/master/docs/protocol
//
// Manifests in the wild are looser than the schema in types.ts (missing
// description, resources as objects, unknown types), so this module validates
// defensively instead of trusting the strict shape.

import { z } from "zod";
import { fetchJson, HttpError, redact } from "./http";

const StreamSchema = z
  .object({
    url: z.string().optional(),
    externalUrl: z.string().optional(),
    infoHash: z.string().optional(),
    fileIdx: z.number().optional(),
    name: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    quality: z.union([z.string(), z.number()]).optional(),
    behaviorHints: z
      .object({
        notWebReady: z.boolean().optional(),
        bingeGroup: z.string().optional(),
        filename: z.string().optional(),
        videoSize: z.number().optional(),
      })
      .passthrough()
      .optional(),
    subtitles: z
      .array(
        z
          .object({ id: z.string().optional(), url: z.string(), lang: z.string().optional() })
          .passthrough()
      )
      .optional(),
  })
  .passthrough();

export const StremioStreamsResponseSchema = z.object({ streams: z.array(StreamSchema) }).passthrough();

export type StremioStreamRecord = z.infer<typeof StreamSchema>;

export const ManifestLiteSchema = z
  .object({
    id: z.string(),
    version: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    types: z.array(z.string()).optional(),
    resources: z.array(z.unknown()).optional(),
    idPrefixes: z.array(z.string()).optional(),
  })
  .passthrough();

export type ManifestLite = z.infer<typeof ManifestLiteSchema>;

export interface AddonSource {
  /** /manifest.json URL. */
  manifestUrl: string;
  name: string;
  priority: number;
}

export interface StreamRequest {
  /** IMDb id (`tt1234567`) when the addon wants it, TMDB id otherwise. */
  id: string;
  type: "movie" | "series" | "anime";
  season?: number;
  episode?: number;
}

/** Accepts a bare addon base URL or a full manifest URL and normalizes both. */
export function normalizeManifestUrl(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (/\/manifest\.json$/i.test(trimmed)) return trimmed;
  if (/\.json$/i.test(trimmed)) return trimmed;
  return `${trimmed}/manifest.json`;
}

export function manifestBase(manifestUrl: string): string {
  return manifestUrl.replace(/\/manifest\.json$/i, "");
}

/**
 * Stremio series ids carry the episode: `tt0944947:1:1`. Movies are bare.
 * Anime goes through IMDb ids too — the addon handles the mapping, not us.
 */
export function stremioStreamId(request: StreamRequest): string {
  if (request.type === "movie") return request.id;
  if (request.season === undefined || request.episode === undefined) return request.id;
  return `${request.id}:${request.season}:${request.episode}`;
}

export function stremioStreamUrl(manifestUrl: string, request: StreamRequest): string {
  const id = stremioStreamId(request);
  return `${manifestBase(manifestUrl)}/stream/${request.type === "movie" ? "movie" : "series"}/${encodeURIComponent(id)}.json`;
}

export async function fetchManifest(manifestUrl: string): Promise<ManifestLite> {
  const payload = await fetchJson<unknown>(manifestUrl, { timeoutMs: 8_000 });
  const parsed = ManifestLiteSchema.safeParse(payload);
  if (!parsed.success) {
    throw new HttpError(`Invalid Stremio manifest at ${redact(manifestUrl)}`, 200, redact(manifestUrl));
  }
  return parsed.data;
}

/** `1080p`, `4K`, `720p`, `CAM`… in title, name, filename or the quality field. */
export function parseQuality(stream: StremioStreamRecord): "4k" | "1080p" | "720p" | "sd" {
  const haystack = [stream.quality, stream.name, stream.title, stream.behaviorHints?.filename]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (/\b(2160p?|4k|uhd)\b/.test(haystack)) return "4k";
  if (/\b1080p?\b/.test(haystack)) return "1080p";
  if (/\b720p?\b/.test(haystack)) return "720p";
  return "sd";
}

/** Human label for the source selector: filename when present, else the addon label. */
export function sourceLabel(stream: StremioStreamRecord, addonName: string): string {
  const filename = stream.behaviorHints?.filename;
  if (filename) return filename;
  if (stream.title) return stream.title;
  if (stream.name) return stream.name;
  return addonName;
}

export interface StremioResult {
  addon: string;
  streams: StremioStreamRecord[];
  error?: string;
}

/**
 * One addon, one request. A dead addon must not fail the whole resolution: the
 * caller collects `error` and keeps what the others returned.
 */
export async function fetchAddonStreams(
  addon: AddonSource,
  request: StreamRequest
): Promise<StremioResult> {
  const url = stremioStreamUrl(addon.manifestUrl, request);

  try {
    const payload = await fetchJson<unknown>(url, { timeoutMs: 8_000 });
    const parsed = StremioStreamsResponseSchema.safeParse(payload);
    if (!parsed.success) {
      return { addon: addon.name, streams: [], error: "Malformed stream response" };
    }
    return { addon: addon.name, streams: parsed.data.streams };
  } catch (error) {
    return {
      addon: addon.name,
      streams: [],
      error: redact(error instanceof Error ? error.message : "Unknown addon error"),
    };
  }
}

/** Runs every addon in parallel, ordered by priority in the caller. */
export async function fetchStreamsFromAddons(
  addons: AddonSource[],
  request: StreamRequest
): Promise<StremioResult[]> {
  return Promise.all(addons.map((addon) => fetchAddonStreams(addon, request)));
}
