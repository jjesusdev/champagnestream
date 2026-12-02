// language: TypeScript, file: packages/sources/src/resolve.ts
// The orchestrator: addons + embeds + debrid, deduped, sorted, with per-provider
// failure isolation. A dead addon or a host that changed its markup lowers the
// result count; it never returns a 500.

import type { DebridClient } from "./debrid";
import { magnetLink } from "./debrid";
import { detectEmbedProvider, resolveEmbed } from "./embeds";
import { redact } from "./http";
import {
  fetchAddonStreams,
  parseQuality,
  sourceLabel,
  type AddonSource,
  type StreamRequest,
  type StremioStreamRecord,
} from "./stremio";
import type { StreamSource } from "./types";

// Re-export AddonSource for consumers
export type { AddonSource } from "./stremio";

export interface ResolveInput {
  /** IMDb id when the catalog can provide one; addons key on it. */
  imdbId?: string;
  tmdbId?: string;
  mediaType: "movie" | "tv" | "anime";
  season?: number;
  episode?: number;
  title?: string;
}

export interface ResolveConfig {
  addons?: AddonSource[];
  debrid?: DebridClient | null;
  embedUrls?: string[];
  /** Uncached torrents need a debrid download; off by default so requests stay fast. */
  allowUncached?: boolean;
  timeoutMs?: number;
}

export interface ResolveFailure {
  provider: string;
  message: string;
}

export interface ResolveResult {
  sources: StreamSource[];
  failures: ResolveFailure[];
}

const QUALITY_RANK: Record<StreamSource["quality"], number> = {
  "4k": 4,
  "1080p": 3,
  "720p": 2,
  sd: 1,
};

function toRequest(input: ResolveInput): StreamRequest | null {
  const id = input.imdbId ?? (input.tmdbId ? `tmdb:${input.tmdbId}` : undefined);
  if (!id) return null;

  if (input.mediaType === "movie") {
    return { id, type: "movie" };
  }

  return {
    id,
    type: input.mediaType === "anime" ? "anime" : "series",
    season: input.season,
    episode: input.episode,
  };
}

function normalizeLanguage(name: string): string[] {
  const languages = new Set<string>();
  for (const match of name.matchAll(/\b(sub|dub|multi|latino|castellano|vose|vostfr)\b/gi)) {
    const value = (match[1] ?? "").toLowerCase();
    if (value) languages.add(value);
  }
  return [...languages];
}

function mapStremioStream(
  stream: StremioStreamRecord,
  addonName: string,
  url: string,
  type: StreamSource["type"]
): StreamSource {
  const label = sourceLabel(stream, addonName);
  return {
    id: `${type}-${addonName}-${url}`.slice(0, 200),
    name: label,
    type,
    quality: parseQuality(stream),
    languages: normalizeLanguage(`${stream.name ?? ""} ${stream.title ?? ""} ${label}`),
    subtitles: (stream.subtitles ?? [])
      .filter((track) => Boolean(track.url))
      .map((track) => ({
        lang: track.lang ?? "und",
        label: track.lang ?? "Unknown",
        url: track.url,
        default: false,
        format: "vtt" as const,
      })),
    url,
    requiresAuth: false,
    behaviorHints: stream.behaviorHints?.bingeGroup
      ? { bingeGroup: stream.behaviorHints.bingeGroup }
      : undefined,
    headers: {},
  };
}

async function resolveStream(
  stream: StremioStreamRecord,
  addonName: string,
  config: ResolveConfig,
  request: StreamRequest,
  failures: ResolveFailure[]
): Promise<StreamSource | null> {
  if (stream.url) {
    // Embed hosts are exposed as direct URLs by some addons.
    return mapStremioStream(stream, addonName, stream.url, "stremio");
  }

  const infoHash = stream.infoHash;
  if (!infoHash) return null;

  if (!config.debrid) {
    failures.push({
      provider: addonName,
      message: `Torrent result for ${request.id} needs a debrid account`,
    });
    return null;
  }

  try {
    const cached = await config.debrid.isCached(infoHash);
    if (!cached && !config.allowUncached) {
      failures.push({ provider: addonName, message: `Torrent not cached at ${config.debrid.type}` });
      return null;
    }

    const direct = await config.debrid.resolveMagnet(
      magnetLink(infoHash, stream.behaviorHints?.filename),
      { fileIdx: stream.fileIdx, pollMs: config.timeoutMs ?? 15_000 }
    );

    return mapStremioStream(stream, addonName, direct, "debrid");
  } catch (error) {
    failures.push({
      provider: addonName,
      message: redact(error instanceof Error ? error.message : "Debrid resolution failed"),
    });
    return null;
  }
}

function sortSources(sources: StreamSource[]): StreamSource[] {
  return [...sources].sort((a, b) => {
    const byQuality = QUALITY_RANK[b.quality] - QUALITY_RANK[a.quality];
    if (byQuality !== 0) return byQuality;
    return a.name.localeCompare(b.name);
  });
}

export async function resolveSources(
  input: ResolveInput,
  config: ResolveConfig = {}
): Promise<ResolveResult> {
  const failures: ResolveFailure[] = [];
  const collected: StreamSource[] = [];

  const request = toRequest(input);
  if (!request) {
    return { sources: [], failures: [{ provider: "catalog", message: "No external id to resolve from" }] };
  }

  const addons = [...(config.addons ?? [])].sort((a, b) => b.priority - a.priority);

  const addonResults = await Promise.all(
    addons.map(async (addon) => ({
      addon,
      result: await fetchAddonStreams(addon, request),
    }))
  );

  for (const { addon, result } of addonResults) {
    if (result.error) {
      failures.push({ provider: addon.name, message: redact(result.error) });
      continue;
    }
    const resolved = await Promise.all(
      result.streams.map((stream) => resolveStream(stream, addon.name, config, request, failures))
    );
    for (const source of resolved) {
      if (source) collected.push(source);
    }
  }

  const embeds = config.embedUrls ?? [];
  const embedResults = await Promise.all(
    embeds.map(async (embedUrl) => {
      const provider = detectEmbedProvider(embedUrl);
      try {
        const resolved = await resolveEmbed(embedUrl, { timeoutMs: config.timeoutMs ?? 8_000 });
        collected.push({
          id: `embed-${provider}-${resolved.url}`.slice(0, 200),
          name: `${provider} embed`,
          type: "embed",
          quality: "1080p",
          languages: [],
          subtitles: [],
          url: resolved.url,
          requiresAuth: false,
          headers: resolved.headers,
        });
      } catch (error) {
        failures.push({
          provider,
          message: redact(error instanceof Error ? error.message : "Embed resolution failed"),
        });
      }
    })
  );
  await Promise.all(embedResults);

  // Same URL from two addons is one source; the first (highest priority) wins.
  const seen = new Set<string>();
  const deduped = collected.filter((source) => {
    if (seen.has(source.url)) return false;
    seen.add(source.url);
    return true;
  });

  return { sources: sortSources(deduped), failures };
}
