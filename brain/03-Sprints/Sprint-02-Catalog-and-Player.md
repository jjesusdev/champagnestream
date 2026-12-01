---
type: sprint
sprint: 2
status: active
updated: 2026-12-01
tags: [sprint, catalog, player]
---

# Sprint 2 — Catalog & Player

**Goal**: full catalog pages and a video that actually plays.

**Done when**: a real stream plays in the browser from a resolved source, progress persists to `WatchHistory`, and grids scroll without page reloads.

## Task order (execute top to bottom)

### 1. AniList mapper — make `/anime` real — **DONE** (evidence in [[01-Session-State]])
- [x] Wire `mapAniListToUnified()` in `packages/catalog/src/anilist.ts`; today the file exists but nothing calls it.
- [x] Use the type codes from recon: `0=TV, 1=Movie, 2=OVA, 3=Special, 4=ONA, 5=Music, 6=Other` (see [[Upstream-watched-cx]]).
- [x] `getAnimeFeed(page)` in `server-catalog.ts`, replacing the TMDB `genre 16` fallback.
- [x] Cache: in-process TTL (10 min, 200 entries) — POST bodies bypass the Next data cache. See [[ADR-0009-anilist-first-class-source]].
- **Accept**: `/anime` shows titles AniList has and TMDB does not.

### 2. Infinite scroll catalog
- [ ] Add `@tanstack/react-query` + `@tanstack/react-virtual` to `apps/web`.
- [ ] `useCatalogFeed(kind, sort)` client hook → `GET /api/catalog/[kind]?page=N`.
- [ ] Intersection-observer sentinel; prefetch next page at 70% scroll.
- [ ] Keep the RSC first page as the hydration seed — do not lose SSR.
- [ ] Virtualize only past ~200 cards; below that, plain grid renders faster.
- **Accept**: scrolling 10 pages never shows a full-page spinner; no duplicate keys.

### 3. Player package — **ENGINES DONE**, settings persistence pending
- [x] Implement `HlsPlayer` with `hls.js@1.5.14`, falling back to native `canPlayType`.
- [x] Implement `DashPlayer` with `shaka-player@4.7.0`, lazy-imported (≈ 400 KB, do not ship it in the main bundle).
- [x] `<VideoPlayer source={StreamSource} onProgress={fn} />` — one surface, protocol-agnostic.
- [x] Keyboard map: space, ←/→ ±10 s, ↑/↓ volume, `f` fullscreen, `m` mute, `c` captions.
- [ ] Persist volume and quality cap in `localStorage`; read `UserSettings` when signed in.
- **Accept**: an `.m3u8` and a `.mp4` both play; no console errors on unmount.

### 4. Watch page wiring — **PARTIAL**
- [x] Replace the stub at `apps/web/src/app/browse/[type]/[id]/watch/page.tsx`.
- [ ] Server-side source resolution: `GET /api/streams/[type]/[id]` returning `StreamSource[]`.
- [ ] Quality selector driven by `UserSettings.qualityPreference` (`getQualities()` exists on the HLS handle, not yet surfaced).
- [ ] Error boundary + explicit "source failed, trying next" state — silent fallback only for automatic attempts.

### 5. Progress sync — **DONE**
- [x] `POST /api/history` upsert on `[userId, mediaId, mediaType]`, debounce 10 s client-side.
- [x] Resume from `WatchHistory.currentTime` when `0.02 < progress < 0.95`.
- [x] `progress > 0.95` → `completed = true`, no resume.
- [ ] Feed `/home` "Continue Watching" from real data — it is mocked today in `continue-watching.tsx`.
- **Accept**: close the tab mid-episode, reopen, resume lands within 5 s of where you left.

### 6. Detail page depth
- [ ] Cast row from `credits` (already in the TMDB schema).
- [ ] Trailer embed from `videos` (`site === "YouTube"`, `type === "Trailer"`).
- [ ] Episode list per season for TV — needs `getSeasonDetails(id, season)`.
- [ ] Similar titles row from `/movie/{id}/similar`.

## Files this sprint touches

```
packages/catalog/src/anilist.ts          (mapper + queries)
packages/player/src/                     (hls.ts, dash.ts, video-player.tsx, index.ts)
apps/web/src/lib/server-catalog.ts       (anime feed)
apps/web/src/components/media/           (virtualized grid)
apps/web/src/app/browse/[type]/[id]/     (detail + watch)
apps/web/src/app/api/                    (catalog, streams, history)
apps/web/src/components/home/continue-watching.tsx
```

## Risks

| Risk | Mitigation |
|---|---|
| No real debrid account or addon to test source resolution | Ship the resolver against a public test HLS stream first; wire providers behind an interface |
| Shaka bundle size | Dynamic import inside the DASH branch only |
| AniList schema drift | Zod already used in `@repo/catalog`; parse, do not cast |
| Progress writes flooding Postgres | Debounce + `UPDATE`-only upsert, no transaction per tick |

Prev: [[Sprint-01-Foundation]] · Next: [[Sprint-03-IPTV-and-Sources]]
