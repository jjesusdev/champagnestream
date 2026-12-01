---
type: reference
status: active
updated: 2026-12-01
tags: [reference, routes]
---

# API routes and pages

Every route that exists today. Generated from `apps/web/src/app` — if this list and the filesystem disagree, the filesystem wins.

## Pages

| Route | File | Mode | Status |
|---|---|---|---|
| `/` | `app/page.tsx` | RSC | 307 → `/home` |
| `/home` | `app/home/page.tsx` | RSC, `force-dynamic` (session + DB) | hero + real continue watching + 4 rows |
| `/movies` | `app/movies/page.tsx` | RSC seed + client infinite grid | page 1 server-rendered, rest from `/api/catalog/movies` |
| `/shows` | `app/shows/page.tsx` | RSC seed + client infinite grid | page 1 server-rendered, rest from `/api/catalog/shows` |
| `/anime` | `app/anime/page.tsx` | RSC, `force-dynamic` | live AniList feed, sort tabs, TMDB fallback on error |
| `/search` | `app/search/page.tsx` | RSC, uncached | `?q=` + `?page=` |
| `/live-tv` | `app/live-tv/page.tsx` | static | hardcoded groups, DB-driven in Sprint 3 |
| `/browse/[type]/[id]` | `app/browse/[type]/[id]/page.tsx` | RSC + `generateMetadata`, `?season=N` | detail, cast, trailer, episode list, play CTA |
| `/browse/[type]/[id]/watch` | `.../watch/page.tsx` | RSC + client player | real playback, progress sync, resume |
| `/profile` | `app/profile/page.tsx` | RSC, guarded | redirects to `/auth/signin` |
| `/settings` | `app/settings/page.tsx` | RSC, guarded | read-only summary |
| `/auth/signin` | `app/auth/signin/page.tsx` | client | credentials + 3 OAuth buttons |
| `/auth/register` | `app/auth/register/page.tsx` | client | creates then signs in |
| `/auth/error` | `app/auth/error/page.tsx` | RSC | maps NextAuth error codes |

`type` in `/browse/[type]/[id]` accepts `movie`, `tv` and `anime`; anything else 404s. Anime ids carry an `anilist-` prefix (`/browse/anime/anilist-21`).

## API

| Route | Method | Body / params | Returns |
|---|---|---|---|
| `/api/auth/[...nextauth]` | GET, POST | NextAuth protocol | session, csrf, callbacks |
| `/api/auth/register` | POST | `{name?, email, password≥8}` | `201 {user}` / `400` invalid / `409` exists / `500` |
| `/api/history` | POST | `{mediaId, mediaType, currentTime, duration, completed?}` — session required | upserted `WatchHistory` / `401` / `400` |
| `/api/history` | GET | `?mediaId=&mediaType=` — session required | `{history}` or `null` / `401` |
| `/api/catalog/[kind]` | GET | `?page=N&sort=` — `kind` ∈ `movies|movie|shows|tv|anime` | `{items, page, totalPages, hasMore}` / `404` unknown kind |

## Planned (Sprint 2+)

| Route | Purpose |
|---|---|
| `GET /api/streams/[type]/[id]` | resolve `StreamSource[]` server-side |
| `GET /api/health` | `{db, redis, resolver}` |

## Component inventory

```
components/home/    hero, continue-watching, trending-row, category-sections
components/layout/  header, footer
components/media/   poster-card, media-grid, media-row
components/ui/      button (shim → @repo/ui)
```

`lib/server-catalog.ts` is the only place that talks to TMDB from the app. Every function returns a safe fallback when `TMDB_API_KEY` is missing.

Architecture context: [[Architecture-Overview]].
