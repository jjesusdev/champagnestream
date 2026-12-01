---
type: sprint
sprint: 2
status: closed
updated: 2026-12-01
tags: [sprint, catalog, player]
---

# Sprint 2 — Catalog & Player

**Goal**: full catalog pages and a video that actually plays.

**Done when**: a stream plays in the browser, progress persists to `WatchHistory`, and grids scroll without page reloads.

**Status: closed 2026-12-01.** Evidence in [[01-Session-State]]. The one piece not built here is the *source resolver* — it was always [[Sprint-03-IPTV-and-Sources]] scope, and the watch page already consumes `StreamSource[]` behind an interface, so swapping the demo provider for a real one touches one file (`apps/web/src/lib/demo-stream.ts` → `apps/web/src/lib/streams.ts`).

## Tasks

### 1. AniList mapper — **DONE**
- [x] `mapAniListToUnified()` wired; absolute CDN image URLs via `posterUrl`/`backdropUrl`.
- [x] Format/status codes from recon, HTML stripped from descriptions.
- [x] `getAnimeFeed(page, sort)` in `server-catalog.ts`, TMDB `genre 16` demoted to an error fallback.
- [x] Cache: in-process TTL (10 min, 200 entries) — POST bodies bypass the Next data cache. See [[ADR-0009-anilist-first-class-source]].
- [x] `streamingEpisodes` mapped into `Episode[]` with numbers parsed from titles.
- **Accept**: `/anime` shows titles AniList has and TMDB does not. ✅

### 2. Infinite scroll catalog — **DONE**
- [x] `GET /api/catalog/[kind]?page=N&sort=` → `{items, page, totalPages, hasMore}`.
- [x] `useInfiniteQuery` + IntersectionObserver sentinel with a 600px margin.
- [x] RSC renders page 1 and seeds the query as `initialData` — no second request for the first screen.
- [x] Dedupe across page boundaries by `${type}-${id}`.
- [x] `Load more` fallback button, error retry, `End of catalog` terminator.
- [x] **Not virtualized** — see [[ADR-0010-no-grid-virtualization]]. `@tanstack/react-virtual` was installed and then removed.
- **Accept**: scroll past page 5 without a full-page spinner; no duplicate keys. ✅

### 3. Player package — **DONE**
- [x] `attachHls()` with `hls.js@1.5.14`, native `canPlayType` path for Safari, one-shot recovery for network/media errors.
- [x] `attachShaka()` with `shaka-player@4.7.0`, dynamically imported (≈ 400 KB stays out of the bundle).
- [x] `VideoPlayer` — protocol detection, source fallback chain, keyboard map, resume.
- [x] Quality menu built from `MANIFEST_PARSED` levels (`Auto` + each rendition).
- [x] Volume and mute persisted in `localStorage` (`watched:player:volume`, `watched:player:muted`).
- [x] Subtitle tracks rendered as `<track kind="subtitles">` from `sources[].subtitles` merged with the `subtitles` prop; selector hides itself when the source ships none. `c` toggles. Only WebVTT is renderable — SRT/ASS are labelled as such instead of faking it.
- [x] HLS audio switching via `audioTracks()`/`setAudioTrack()` from `AUDIO_TRACKS_UPDATED`; selector appears only with 2+ tracks.
- [x] Tests: `pnpm test` → `packages/player/src/protocol.test.ts`, 12 cases over `detectKind` / `mergeSubtitles` / `defaultSubtitleIndex` / `isRenderableSubtitle`. Vitest, wired through turbo.
- **Accept**: `.m3u8` and `.mp4` both play; quality menu appears only when the manifest exposes levels. ✅

### 4. Watch page wiring — **DONE (demo sources)**
- [x] Real watch page with `WatchExperience` client surface.
- [x] Error state: named failure + "Try next source" button, not a silent swallow.
- [x] Quality selector surfaced from the HLS handle.
- [ ] Source resolver endpoint — moved to [[Sprint-03-IPTV-and-Sources]], with `StreamSource[]` as the seam.
- [x] `/browse/[type]/[id]/watch` first-load JS: **3.54 kB** with engines dynamic.

### 5. Progress sync — **DONE**
- [x] `POST /api/history` upsert on the unique `[userId, mediaId, mediaType]` (migration `1_watch_history_unique`).
- [x] 10 s client debounce + flush on `pagehide`/`visibilitychange`.
- [x] Resume from `currentTime`; completion at `progress >= 0.95`.
- [x] `/home` Continue Watching reads the table for the session user, newest first, 10 rows.
- **Accept**: close mid-episode, reopen, resume lands where you left. ✅

### 6. Detail page depth — **DONE**
- [x] Cast row (12 credited, w185 portraits).
- [x] YouTube trailer embed via `youtube-nocookie.com` when `videos` carries one.
- [x] Episode list per season for TV (`getSeasonDetails` + `?season=N` selector).
- [x] Anime episode list from AniList `streamingEpisodes`, with the official stream link.
- [ ] Similar titles row — deferred to [[Sprint-03-IPTV-and-Sources]] with the recommendations work.

## Files this sprint touched

```
packages/catalog/src/anilist.ts          mapper, TTL cache, streamingEpisodes
packages/catalog/src/tmdb.ts             getSeasonDetails
packages/catalog/src/types.ts            Episode, TMDBSeasonDetails, posterUrl/backdropUrl
packages/player/src/hls.ts               onReady, levels, currentLevel
packages/player/src/video-player.tsx     quality menu, volume/mute persistence
packages/player/src/shaka.d.ts           ambient module declaration
apps/web/src/app/api/catalog/[kind]      pagination endpoint
apps/web/src/app/api/history             progress read/write
apps/web/src/components/media/           infinite-grid.tsx
apps/web/src/app/browse/[type]/[id]/     detail depth + watch page
apps/web/src/app/home/page.tsx           real Continue Watching
apps/web/src/components/home/            continue-watching.tsx now props-driven
packages/player/src/protocol.ts           detectKind, mergeSubtitles, defaultSubtitleIndex
packages/player/src/protocol.test.ts      12 vitest cases
apps/web/public/subs/                     demo.en.vtt + demo.es.srt.txt fixtures
```

## Definition of done

- [x] Catalog pages: infinite scroll (filters and search exist but are not wired to the grid)
- [x] Detail pages: metadata, posters, seasons/episodes for TV
- [x] Player plays HLS + DASH (test streams)
- [x] Subtitles load, switch (VTT); SRT/ASS detected and labelled, not converted
- [x] Audio tracks switch (HLS multi-audio)
- [x] Progress saved/resumed
- [x] Tests pass (`pnpm test`, 12/12)

## Risks that materialized

| Risk | What happened |
|---|---|
| Arbitrary CDNs on episode stills | AniList thumbnails come from Crunchyroll/HIDIVE hosts that `next/image` refuses. Fixed with `unoptimized` on those stills instead of an allowlist per provider. |
| `next dev` and `pnpm build` sharing `.next` | Bit this sprint: every route 500s with `__webpack_modules__[moduleId] is not a function`. Runbook entry 8d. |
| Ephemeral Postgres | `/tmp/opencode/pg` was swept mid-session; rebuilt in ~2 min from the runbook. |

Prev: [[Sprint-01-Foundation]] · Next: [[Sprint-03-IPTV-and-Sources]]
