---
type: architecture
status: partial
updated: 2026-12-01
tags: [architecture, player, sources]
---

# Player and sources

**Player is implemented.** `@repo/player` ships `VideoPlayer` (dynamic HLS/DASH engines, keyboard map, source fallback, resume) and `useProgressReporter` (10 s debounce + flush on hide). **Sources is still types only** — the watch page plays public demo streams until the resolver exists in [[Sprint-03-IPTV-and-Sources]].

## Why a custom wrapper

`hls.js` handles HLS in browsers without native support; `shaka-player` handles DASH and adds DRM. Wrapping both behind one component means callers never branch on protocol. Decision and rejected alternatives: [[ADR-0006-custom-player-hls-shaka]].

## Contract

```ts
// @repo/player
type StreamProtocol = "hls" | "dash" | "progressive";
type StreamSource = {
  url: string;
  protocol: StreamProtocol;
  quality?: Quality;
  headers?: Record<string, string>;   // referrer, user-agent for IPTV
  subtitles?: SubtitleTrack[];
  drm?: PlayReadyConfig;
};
```

The `headers` field is load-bearing: many IPTV and debrid streams require `Referer`/`User-Agent`, and browsers will not let you set them on a plain `<video>`. HLS/DASH loaders can.

## Source resolution order

```
1. User's Stremio addons      (ordered by StremioAddon.priority)
2. User's Debrid account      (Real-Debrid → unpack, get direct link)
3. Direct embeds              (host pages, scraped server-side)
4. IPTV direct stream         (M3U / Xtream, for live channels)
```

Every candidate returns a normalized `StreamSource`. The player picks by `UserSettings.qualityPreference` and `dataSaver`, then falls back on error. Fallback must be silent — a failed source is normal, not an incident.

## Progress sync

- Local position tracked in the player component.
- Debounced write (≈ 10 s) to `POST /api/history` → `WatchHistory` upsert on `[userId, mediaId, mediaType]`.
- On mount, resume from `currentTime` if `progress` is between 0.02 and 0.95; otherwise start at 0.
- `progress > 0.95` sets `completed = true`. Do not resume something finished.

The `WatchHistory` model already supports this: `progress` (0..1), `currentTime`, `duration`, `completed`, `watchedAt`.

## What is actually built

```
packages/player/src/hls.ts           attachHls() — native Safari path, hls.js elsewhere,
                                     network/media error recovery before surfacing
packages/player/src/shaka.ts         attachShaka() — dynamic import, ~400 KB kept out of the bundle
packages/player/src/video-player.tsx VideoPlayer — protocol detection by URL, fallback chain,
                                     keyboard map (space, ←→, ↑↓, f, m), resume on loadedmetadata,
                                     quality menu from MANIFEST_PARSED, volume/mute in localStorage
packages/player/src/hooks.ts         useProgressReporter — one write / 10 s + flush on pagehide
apps/web/src/app/api/history        POST upsert / GET read, 401 without a session
```

Measured: `/browse/[type]/[id]/watch` is 3.04 kB first-load JS — the engines stay out of the initial chunk. Do not move the imports to the top of the file.

## Server-side constraint

CORS kills browser-only resolution for most debrid and embed sources. Resolution must run server-side (API route now, FastAPI service later) and return a playable URL. Plan for that now; do not design a client that fetches provider APIs directly.

## Live TV difference

IPTV is not "a movie with a URL". Channels are continuous, EPG is a time window, and there is no duration to track. Player surface for live needs: channel switcher, EPG strip, no progress bar. Handle it as a separate mode, not a special case of VOD.

Related: [[Sprint-02-Catalog-and-Player]], [[Upstream-watched-cx]].
