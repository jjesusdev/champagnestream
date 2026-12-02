// language: TypeScript, file: packages/iptv/src/xtream.ts
// Xtream Codes API client helpers. The protocol is a set of `player_api.php`
// actions returning JSON; there is no spec beyond what panels agree on.

import type { EPGEvent, IPTVChannel, XtreamCategory, XtreamEPG, XtreamStream } from "./types";

function trimBase(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

/** `player_api.php` URL with credentials in the query string, as panels expect. */
export function xtreamApiUrl(
  baseUrl: string,
  credentials: { username: string; password: string },
  action?: string,
  extra: Record<string, string | number> = {}
): string {
  const url = new URL(`${trimBase(baseUrl)}/player_api.php`);
  url.searchParams.set("username", credentials.username);
  url.searchParams.set("password", credentials.password);
  if (action) url.searchParams.set("action", action);
  for (const [key, value] of Object.entries(extra)) {
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** HLS endpoint for a live stream. `.ts` is the panel default; browsers need `.m3u8`. */
export function xtreamStreamUrl(
  baseUrl: string,
  credentials: { username: string; password: string },
  streamId: number,
  extension: "m3u8" | "ts" = "m3u8"
): string {
  return `${trimBase(baseUrl)}/live/${encodeURIComponent(credentials.username)}/${encodeURIComponent(
    credentials.password
  )}/${streamId}.${extension}`;
}

export function parseXtreamCategories(payload: unknown): XtreamCategory[] {
  if (!Array.isArray(payload)) return [];
  return payload.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) return [];
    const row = entry as Record<string, unknown>;
    const id = row.category_id;
    const name = row.category_name;
    if (id === undefined || typeof name !== "string") return [];
    return [
      {
        category_id: String(id),
        category_name: name,
        parent_id: typeof row.parent_id === "number" ? row.parent_id : undefined,
      },
    ];
  });
}

/** Panels return `[]` for an empty list and `{"user_info":...}` for a bad login. */
export function parseXtreamStreams(payload: unknown): XtreamStream[] {
  if (!Array.isArray(payload)) return [];
  return payload.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) return [];
    const row = entry as Record<string, unknown>;
    if (typeof row.name !== "string" || typeof row.stream_id !== "number") return [];
    return [
      {
        num: typeof row.num === "number" ? row.num : 0,
        name: row.name,
        stream_type: typeof row.stream_type === "string" ? row.stream_type : "live",
        stream_id: row.stream_id,
        stream_icon: typeof row.stream_icon === "string" ? row.stream_icon : undefined,
        epg_channel_id: typeof row.epg_channel_id === "string" ? row.epg_channel_id : undefined,
        category_id: row.category_id === undefined ? undefined : String(row.category_id),
        tv_archive: typeof row.tv_archive === "number" ? row.tv_archive : undefined,
        direct_source: typeof row.direct_source === "string" ? row.direct_source : undefined,
      },
    ];
  });
}

export interface XtreamChannelOptions {
  baseUrl: string;
  username: string;
  password: string;
  categories?: XtreamCategory[];
}

export function mapXtreamChannels(
  streams: XtreamStream[],
  options: XtreamChannelOptions
): IPTVChannel[] {
  const groups = new Map((options.categories ?? []).map((c) => [c.category_id, c.category_name]));

  return streams.map((stream, index) => {
    const group = stream.category_id ? groups.get(stream.category_id) : undefined;
    return {
      // Stream ids are unique per panel; the source id is added by the sync job.
      id: `xtream:${stream.stream_id}`,
      name: stream.name,
      group,
      logo: stream.stream_icon,
      tvgId: stream.epg_channel_id,
      tvgName: stream.name,
      isLive: true,
      streamUrl:
        stream.direct_source && /^https?:\/\//i.test(stream.direct_source)
          ? stream.direct_source
          : xtreamStreamUrl(
              options.baseUrl,
              { username: options.username, password: options.password },
              stream.stream_id
            ),
      sortOrder: stream.num || index,
    } as IPTVChannel;
  });
}

/** `get_simple_data_table` rows are already epoch seconds, unlike XMLTV. */
export function parseXtreamEpg(payload: unknown): XtreamEPG[] {
  const rows = Array.isArray(payload)
    ? payload
    : typeof payload === "object" && payload !== null && Array.isArray((payload as { epg_listings?: unknown }).epg_listings)
      ? ((payload as { epg_listings: unknown[] }).epg_listings)
      : [];

  return rows.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) return [];
    const row = entry as Record<string, unknown>;
    const start = Number(row.start_timestamp ?? row.start);
    const stop = Number(row.stop_timestamp ?? row.end);
    const title = typeof row.title === "string" ? row.title : "";
    if (!Number.isFinite(start) || !Number.isFinite(stop) || !title) return [];

    return [
      {
        channel_id: String(row.channel_id ?? row.epg_channel_id ?? ""),
        start,
        stop,
        // Panel titles are frequently base64 because the schema predates UTF-8
        // everywhere. Decode when it looks encoded, keep the raw text otherwise.
        title: decodeMaybeBase64(title),
        description:
          typeof row.description === "string" ? decodeMaybeBase64(row.description) : undefined,
      },
    ];
  });
}

function decodeMaybeBase64(value: string): string {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length < 8) return value;
  try {
    const decoded = Buffer.from(value, "base64").toString("utf8");
    // Reject mojibake: a real decode of a real title is mostly printable.
    return /^[\p{L}\p{N}\s.,'’"“”\-–—:;!?()&/+%#@[\]]*$/u.test(decoded) ? decoded : value;
  } catch {
    return value;
  }
}

/** Turns Xtream EPG rows into events for channels matched by `epg_channel_id`. */
export function xtreamEpgToEvents(
  rows: XtreamEPG[],
  channelIdByTvgId: Map<string, string>
): EPGEvent[] {
  return rows.flatMap((row) => {
    const channelId = channelIdByTvgId.get(row.channel_id);
    if (!channelId) return [];
    return [
      {
        id: `${channelId}:${row.start * 1000}`,
        channelId,
        title: row.title,
        description: row.description,
        start: row.start * 1000,
        end: row.stop * 1000,
      },
    ];
  });
}
