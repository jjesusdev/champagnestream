---
type: architecture
status: active
updated: 2026-12-01
tags: [architecture, overview]
---

# Architecture overview

A streaming aggregator: it indexes metadata, resolves playable sources, and plays them. It hosts no content — same posture as the reference product.

## Layers

```
┌─────────────────────────────────────────────┐
│ apps/web — Next.js 14 App Router (RSC)      │  UI, routing, session
├─────────────────────────────────────────────┤
│ @repo/catalog  @repo/player  @repo/iptv     │  domain packages, TS source
│ @repo/sources  @repo/auth    @repo/ui       │
├─────────────────────────────────────────────┤
│ @repo/db — Prisma 5.22 → PostgreSQL         │  persistence
└─────────────────────────────────────────────┘
```

Planned, not built: FastAPI service for debrid/source resolution, Go services for catalog and IPTV, BullMQ worker on Redis. See [[Sprint-03-IPTV-and-Sources]].

## Data flow — a browse request

1. Route (`/movies`) is a Server Component with `revalidate = 600`.
2. `src/lib/server-catalog.ts` calls `@repo/catalog`, which hits TMDB with `next: { revalidate }`.
3. If `TMDB_API_KEY` is absent, the wrapper returns an empty feed instead of throwing — pages stay up, empty states render.
4. `MediaGrid` / `MediaRow` render `PosterCard` with `next/image` against `image.tmdb.org` (allowed in `next.config.js` `remotePatterns`).

## Data flow — a playback request (target design)

1. `/browse/[type]/[id]` renders detail from TMDB.
2. Player page asks `@repo/sources` for candidates: Stremio addons → Debrid → direct embeds.
3. `@repo/player` picks a stream by quality and protocol (`hls.js` for `.m3u8`, Shaka for DASH).
4. Progress writes debounce to `WatchHistory` (model already exists with `progress`, `currentTime`, `duration`).

## Boundaries that matter

- **Packages are consumed as TypeScript source**, not built artifacts. Consequence: no `declaration` emit, no build step, instant HMR across workspaces. See [[ADR-0004-packages-as-ts-source]].
- **`@repo/catalog` is server-only.** It uses `next.revalidate` fetch options; importing it into a client component breaks the build.
- **Auth lives in a package, not the app.** `apps/web` only mounts handlers and consumes `auth()`.

## Rendering strategy

| Route | Mode | Notes |
|---|---|---|
| `/home` | RSC + `revalidate 600` | TMDB feed, hero from first trending item |
| `/movies` `/shows` `/anime` | RSC + `searchParams` | pagination today, infinite scroll in Sprint 2 |
| `/search` | RSC, uncached | reads `?q=`, server-side form |
| `/browse/[type]/[id]` | RSC + `generateMetadata` | detail + seasons |
| `/browse/[type]/[id]/watch` | RSC shell | player is a client island in Sprint 2 |
| `/profile` `/settings` | RSC, `auth()` guard | redirect to `/auth/signin` |
| `/live-tv` | static | placeholder groups until IPTV is wired |

Related: [[Monorepo-Map]], [[Data-Model]], [[Auth-Flow]].
