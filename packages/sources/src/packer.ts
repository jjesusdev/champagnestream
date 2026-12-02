// language: TypeScript, file: packages/sources/src/packer.ts
// Unpacks the Dean Edwards packer used by most embed hosts to hide their player
// config (`eval(function(p,a,c,k,e,d){...}('encrypted',62,123,'a|b|c',0,{}))`).
// Running the payload is not an option on a server, so this reimplementation
// follows the algorithm instead of evaluating it.

import { absoluteUrl } from "./http";

const PACKED_PATTERN =
  /eval\(\s*function\s*\(\s*p\s*,\s*a\s*,\s*c\s*,\s*k\s*,\s*e\s*,\s*(?:d|r)\s*\)\s*\{[\s\S]*?\}\s*\(\s*(['"])([\s\S]*?)\1\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(['"])([\s\S]*?)\5\s*\.\s*split\s*\(\s*(['"])\|\7\s*\)/;

function decodeWord(payload: string, radix: number): string {
  return payload
    .split(/\b/)
    .map((token) => {
      const value = Number.parseInt(token, radix);
      return Number.isFinite(value) && String(value) === token ? value.toString(radix) : token;
    })
    .join("");
}

/**
 * Returns the unpacked script, or null when the input is not a packer call.
 *
 * The word list can contain empty slots on purpose (the payload uses `||`);
 * the classic implementation assigns each slot to its own index in that case,
 * which is what `dictionary[index] ?? encode(index)` reproduces.
 */
export function unpack(source: string): string | null {
  const match = PACKED_PATTERN.exec(source);
  if (!match) return null;

  const payload = match[2];
  const radix = Number.parseInt(match[3] ?? "", 10);
  const count = Number.parseInt(match[4] ?? "", 10);
  const words = (match[6] ?? "").split("|");

  if (!payload || !Number.isFinite(radix) || !Number.isFinite(count) || radix < 2 || radix > 62) {
    return null;
  }

  // Unescape the JS string literal the payload arrived in.
  const body = payload
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, "\\")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t");

  // Build dictionary, skipping empty slots (classic packer behavior: empty entries collapse indices)
  const dictionary: string[] = [];
  for (let index = 0; index < count; index += 1) {
    const word = words[index] ?? "";
    if (word !== "") dictionary.push(word);
  }

  // Word references are base-`radix` numbers. Since we collapsed the dictionary,
  // we need to map from the original index to the collapsed index.
  const indexMap: number[] = [];
  let collapsed = 0;
  for (let index = 0; index < count; index += 1) {
    if (words[index] !== "") {
      indexMap[index] = collapsed;
      collapsed += 1;
    } else {
      indexMap[index] = -1; // empty slot
    }
  }

  return body.replace(/\b\w+\b/g, (token): string => {
    const originalIndex = Number.parseInt(token, radix);
    const collapsedIndex = indexMap[originalIndex] ?? -1;
    if (collapsedIndex >= 0 && collapsedIndex < dictionary.length) {
      return dictionary[collapsedIndex] as string;
    }
    return "";
  });
}

const URL_PATTERNS: RegExp[] = [
  // Player config objects: jwplayer(...).setup({ file: "..." }), sources: [{ file: ... }]
  /["']?(?:file|src|source|stream_url|video_url|hls|url)["']?\s*[:=]\s*["']([^"']+\.(?:m3u8|mp4|mpd)(?:\?[^"']*)?)["']/gi,
  // Bare literals anywhere in the markup.
  /["'](https?:\/\/[^"'\s]+\.(?:m3u8|mp4|mpd)(?:\?[^"'\s]*)?)["']/gi,
  // Protocol-relative literals.
  /["'](\/\/[^"'\s]+\.(?:m3u8|mp4|mpd)(?:\?[^"'\s]*)?)["']/gi,
];

/**
 * Pulls every playable URL out of a page or unpacked config. Order is
 * preserved: the first match is usually the one the host's own player uses.
 */
export function extractPlayableUrls(source: string, baseUrl: string): string[] {
  const found: string[] = [];
  const seen = new Set<string>();

  const input = unpack(source) ?? source;

  for (const pattern of URL_PATTERNS) {
    for (const match of input.matchAll(pattern)) {
      const raw = match[1] as string;
      if (!raw) continue;
      const cleaned = raw.replace(/\\\//g, "/");
      const resolved = absoluteUrl(cleaned, baseUrl);
      if (!resolved || seen.has(resolved)) continue;
      // Ad and tracker URLs share the extension suffix often enough that the
      // path has to look like media, not like a redirect endpoint.
      const urlObj = new URL(resolved);
      // Only accept URLs where the media extension is in the PATHNAME, not just query string.
      // redirect.php?file=video.m3u8 is not a direct media URL.
      if (!/\.(m3u8|mp4|mpd)(\?|$)/i.test(urlObj.pathname)) {
        continue;
      }
      seen.add(resolved);
      found.push(resolved);
    }
  }

  return found;
}

/** Provider-specific header hints embedded in the page (Referer, Origin). */
export function extractHeaders(source: string): Record<string, string> {
  const headers: Record<string, string> = {};
  const referer = /["']?referer["']?\s*[:=]\s*["']([^"']+)["']/i.exec(source);
  const origin = /["']?origin["']?\s*[:=]\s*["']([^"']+)["']/i.exec(source);
  if (referer?.[1]) headers.referer = referer[1];
  if (origin?.[1]) headers.origin = origin[1];
  return headers;
}

export { decodeWord };
