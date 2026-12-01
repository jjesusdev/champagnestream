---
type: decision
adr: 9
status: accepted
date: 2026-12-01
tags: [adr, catalog, anilist]
---

# ADR-0009 — AniList as a first-class catalog source

## Context
The upstream product ships a static `anime-map.json` mapping AniList ids to TMDB ids, and the first draft of `anilist.ts` fetched that file from `https://watched.cx` at runtime. Two problems: a clone should not depend on the original's CDN for a core page, and the mapper returned `posterPath: null` with an empty overview, so nothing could render.

## Decision
`/anime` reads AniList directly. It needs no API key, so the page works with zero configuration — the only catalog surface that does. AniList ids are carried as `anilist-<id>` in `UnifiedMediaItem.id`, images are absolute URLs (`posterUrl`/`backdropUrl`), and TMDB stays the source for movies and shows.

## Consequences
- `/anime` works on a fresh clone with no TMDB key. It is also the acceptance test for the whole catalog pipeline.
- `UnifiedMediaItem` grew two optional absolute-URL fields. `PosterCard` prefers them and falls back to `images.tmdb.org` paths. Every future non-TMDB source (Kitsu, TVDB) plugs into the same seam.
- Route shape: `/browse/anime/anilist-21`. `parseKind()` and `loadDetail()` in `lib/media-detail.ts` are the single dispatch point; the placeholder `anilist-` prefix is stripped before the API call.
- AniList is queried with **POST**, which the Next data cache does not store. Caching therefore lives in-process in `anilist.ts`: a `Map` with a 10-minute TTL and a 200-entry cap. The `/anime` route is `force-dynamic` because it reads `searchParams`; the memo is what protects the 90 req/min limit. Redis takes over in Sprint 5.
- TMDB↔AniList id mapping (needed to resolve *playback* for anime) is deferred to Sprint 3, where TMDB `/find?external_source=mal_id` does it properly instead of shipping a lookup table.
- The upstream `anime-map.json` dependency is deleted. Nothing calls `watched.cx`.

## Rejected
- **Vendor `anime-map.json` into the repo** — a large static artifact that drifts from upstream and answers a question TMDB `/find` answers authoritatively.
- **Keep fetching from `watched.cx`** — a clone that breaks when the original changes its CDN is not a clone, it is a client.
- **Serve anime through TMDB genre 16** — that was the Sprint 1 stopgap; genre 16 includes Western animation and misses most seasonal anime.
