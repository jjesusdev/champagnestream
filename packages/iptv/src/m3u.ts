// language: TypeScript, file: packages/iptv/src/m3u.ts
// M3U / M3U8 playlist parser. Not a media parser: this reads the *playlist*
// format IPTV providers hand out, which is line-oriented and loosely specified.

import type { IPTVChannel, M3UEntry, ParsedM3U } from "./types";

const ATTR_PATTERN = /([\w-]+)=(?:"([^"]*)"|([^\s,"]+))/g;

function parseAttributes(input: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of input.matchAll(ATTR_PATTERN)) {
    const key = match[1];
    if (!key) continue;
    const value = match[2] ?? match[3] ?? "";
    attributes[key.toLowerCase()] = value;
  }
  return attributes;
}

/** `#EXTINF:-1 tvg-id="bbc.uk" group-title="News",BBC News` → duration, attrs, name */
function parseExtInf(line: string): { duration: number; attrs: Record<string, string>; name: string } {
  const body = line.replace(/^#EXTINF:/i, "");

  // The display name is everything after the first comma that is not inside
  // quotes. Provider names contain commas often enough that splitting on the
  // last comma is wrong and splitting on the first comma inside quotes is worse.
  let depth = 0;
  let separator = -1;
  for (let i = 0; i < body.length; i += 1) {
    const char = body[i];
    if (char === '"') depth = depth === 0 ? 1 : 0;
    else if (char === "," && depth === 0) {
      separator = i;
      break;
    }
  }

  const head = separator === -1 ? body : body.slice(0, separator);
  const name = separator === -1 ? "" : body.slice(separator + 1).trim();
  const durationMatch = /^\s*(-?\d+(?:\.\d+)?)/.exec(head);
  const attrSource = head.replace(/^\s*-?\d+(?:\.\d+)?\s*/, "");

  return {
    duration: durationMatch?.[1] ? Number.parseFloat(durationMatch[1]) : -1,
    attrs: parseAttributes(attrSource),
    name,
  };
}

/** VLC options carry the headers many providers require or the stream 403s. */
function parseVlcOption(line: string): { referrer?: string; userAgent?: string } {
  const body = line.replace(/^#EXTVLCOPT:/i, "").trim();
  const split = body.indexOf("=");
  if (split === -1) return {};
  const key = body.slice(0, split).toLowerCase().trim();
  const value = body.slice(split + 1).trim();
  if (!value) return {};

  if (key === "http-referrer" || key === "http-referer" || key === "referrer") {
    return { referrer: value };
  }
  if (key === "http-user-agent" || key === "user-agent") {
    return { userAgent: value };
  }
  return {};
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Parses an M3U playlist into channels.
 *
 * Deliberate leniency: real playlists omit `#EXTM3U`, skip the name, repeat
 * `tvg-id`, and put attributes on a `#EXTGRP:` line instead of `#EXTINF`. A
 * strict parser rejects a third of the market. Errors are collected, not thrown —
 * one broken entry must not cost the user the other 4 000.
 */
export function parseM3U(text: string): ParsedM3U {
  const errors: string[] = [];
  const channels: IPTVChannel[] = [];
  const groups = new Set<string>();
  const seen = new Set<string>();

  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((line) => line.trim());

  const hasHeader = lines.some((line) => line.startsWith("#EXTM3U"));
  if (!hasHeader && lines.some((line) => line.startsWith("#EXTINF"))) {
    errors.push("Playlist is missing the #EXTM3U header; parsed anyway");
  }

  let pending: Partial<M3UEntry> | null = null;
  let pendingGroup: string | undefined;
  let index = 0;

  for (const line of lines) {
    if (!line) continue;

    if (/^#EXTINF:/i.test(line)) {
      const { attrs, name } = parseExtInf(line);
      pending = {
        name,
        tvgId: attrs["tvg-id"] || undefined,
        tvgName: attrs["tvg-name"] || undefined,
        tvgLogo: attrs["tvg-logo"] || attrs["logo"] || undefined,
        tvgShift: attrs["tvg-shift"] || undefined,
        groupTitle: attrs["group-title"] || undefined,
        tvgChno: attrs["tvg-chno"] || undefined,
        radio: attrs["radio"] === "true" || undefined,
        attributes: attrs,
      };
      pendingGroup = undefined;
      continue;
    }

    if (/^#EXTGRP:/i.test(line)) {
      pendingGroup = line.replace(/^#EXTGRP:/i, "").trim() || undefined;
      continue;
    }

    if (/^#EXTVLCOPT:/i.test(line)) {
      if (pending) {
        const options = parseVlcOption(line);
        if (options.referrer) pending.httpReferrer = options.referrer;
        if (options.userAgent) pending.userAgent = options.userAgent;
      }
      continue;
    }

    // #KODIPROP, #EXT-X-*, #EXTIMG and plain comments carry nothing we store.
    if (line.startsWith("#")) continue;

    if (!pending) {
      errors.push(`Stream URL without #EXTINF: ${line.slice(0, 80)}`);
      continue;
    }

    let url: string;
    try {
      url = new URL(line).toString();
    } catch {
      errors.push(`Invalid stream URL: ${line.slice(0, 80)}`);
      pending = null;
      continue;
    }

    const name = pending.name?.trim() || pending.tvgName || url;
    const group = pending.groupTitle ?? pendingGroup;

    // The same channel often appears twice (SD + HD, or two groups). Keep the
    // first and report the collision rather than shipping duplicate rows.
    const identity = `${pending.tvgId ?? name}|${url}`;
    if (seen.has(identity)) {
      pending = null;
      continue;
    }
    seen.add(identity);

    const channel: IPTVChannel = {
      id: `m3u:${pending.tvgId ? slug(pending.tvgId) : slug(name)}:${index}`,
      name,
      group,
      logo: pending.tvgLogo,
      tvgId: pending.tvgId,
      tvgName: pending.tvgName,
      tvgLogo: pending.tvgLogo,
      tvgShift: pending.tvgShift,
      isLive: true,
      streamUrl: url,
      referrer: pending.httpReferrer,
      userAgent: pending.userAgent,
    };

    if (group) groups.add(group);
    channels.push(channel);
    index += 1;
    pending = null;
    pendingGroup = undefined;
  }

  return { channels, groups: [...groups].sort((a, b) => a.localeCompare(b)), errors };
}

/** Extracts the `url-tvg` / `x-tvg-url` attribute from the header, when present. */
export function parseM3UEpgUrls(text: string): string[] {
  const header = text.split(/\r?\n/).find((line) => /^#EXTM3U/i.test(line.trim()));
  if (!header) return [];

  const attrs = parseAttributes(header);
  const raw = attrs["url-tvg"] ?? attrs["x-tvg-url"] ?? "";
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter((value) => /^https?:\/\//i.test(value));
}
