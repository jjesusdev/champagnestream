// language: TypeScript, file: packages/player/src/protocol.ts
// Pure helpers. Kept out of the React component so they can be tested without a
// DOM: everything the player decides *before* touching a <video> lives here.

export type ProtocolKind = "hls" | "dash" | "progressive";

/**
 * Detects the stream protocol from a URL. Query strings are ignored — signed
 * manifest URLs append tokens, and `?token=1.m3u8` must not become an HLS match.
 */
export function detectKind(url: string): ProtocolKind {
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".m3u8")) return "hls";
  if (clean.endsWith(".mpd")) return "dash";
  return "progressive";
}

export interface SubtitleLike {
  lang: string;
  label: string;
  url: string;
  default: boolean;
  format: "vtt" | "srt" | "ass";
}

/**
 * The player accepts subtitles two ways: on the source, and as a direct prop.
 * Merge them, drop duplicates by URL, and keep the prop's entries first so an
 * explicit override wins over provider metadata.
 */
export function mergeSubtitles<T extends SubtitleLike>(
  fromProps: T[] | undefined,
  fromSource: T[] | undefined
): T[] {
  const seen = new Set<string>();
  const merged: T[] = [];

  for (const track of [...(fromProps ?? []), ...(fromSource ?? [])]) {
    if (!track.url || seen.has(track.url)) continue;
    seen.add(track.url);
    merged.push(track);
  }

  return merged;
}

/**
 * Browsers only render WebVTT through `<track>`. SRT/ASS arrive from providers
 * constantly, so the label carries the warning instead of the player pretending
 * the track works.
 */
export function isRenderableSubtitle(subtitle: SubtitleLike): boolean {
  return subtitle.format === "vtt";
}

/** Which track index should be showing after a source change. -1 means off. */
export function defaultSubtitleIndex(subtitles: SubtitleLike[]): number {
  const index = subtitles.findIndex((track) => track.default && isRenderableSubtitle(track));
  return index >= 0 ? index : -1;
}
