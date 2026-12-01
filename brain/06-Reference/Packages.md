---
type: reference
status: active
updated: 2026-12-01
tags: [reference, packages]
---

# Packages and exports

## `@repo/catalog`

Server-only. Exports everything from `types.ts`, `tmdb.ts`, `anilist.ts`.

TMDB surface: `getTrending`, `discoverMovies`, `discoverTV`, `getMovieDetails`, `getTVDetails`, `getNowPlayingMovies`, `getTopRatedTV`, `searchMulti`, `mapMovieToUnified`, `mapTVToUnified`.

Zod schemas are **values**, not types. `import type { TMDBMovie }` is wrong — it breaks validation at the call site. Import them as values.

Shared schemas: `TMDBCreditsSchema`, `TMDBImagesSchema`. `TMDBTVSchema` carries `credits` and `videos` so detail pages do not need a second request.

Fetch caching uses:

```ts
type CachedRequestInit = RequestInit & { next?: { revalidate?: number } };
```

Needed because the DOM `RequestInit` type does not know about Next's `next` field.

AniList surface: `getAnimePage`, `getAnimeDetails`, `searchAnime`, `mapAniListToUnified`, `ANILIST_FORMATS`, `ANILIST_SORTS`. No API key, in-process 10-minute cache, absolute CDN image URLs. See [[ADR-0009-anilist-first-class-source]].

## `@repo/auth`

Exports `auth`, `handlers`, `signIn`, `signOut`, `registerUser`, and the `Session`/`JWT` augmentations. Depends on `@repo/db`.

`registerUser({ email, password, name? })` → creates `User` + `UserSettings`, bcrypt cost 12, throws `"Email already registered"` on conflict. The route maps that message to `409`.

## `@repo/db`

Prisma client singleton (dev-mode global reuse to survive HMR) plus the generated client types. Scripts: `db:generate`, `db:push`, `db:migrate`, `db:studio`, `db:seed`.

## `@repo/ui`

Root export: `Button`, `ButtonProps`, `buttonVariants`, `cn`. Subpaths: `./lib/utils`, `./components/*`.

`Button` variants: `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`, `watched` (brand red). Props include `loading` and `size`.

Because `apps/web` has its own `components/ui/button.tsx` shim re-exporting from `@repo/ui`, **import from `@/components/ui/button` in the app**, never `@repo/ui/button` — that subpath is not in the export map and fails typecheck.

## `@repo/player`

Implemented. Root export: `VideoPlayer`, `useProgressReporter`, all types. Engines live behind subpath exports so a server import never pulls the libraries:

- `@repo/player/hls` — `attachHls()`, `isHlsSupported()`
- `@repo/player/shaka` — `attachShaka()`, lazy-imported

`protocol.ts` holds the DOM-free decisions: `detectKind()` (URL → hls/dash/progressive, query-string aware), `mergeSubtitles()` (prop tracks ahead of source tracks, dedupe by URL), `defaultSubtitleIndex()` (first renderable track marked default, else -1), `isRenderableSubtitle()` (WebVTT only). Tests live beside it and run with `pnpm test` (vitest, 12 cases).

`shaka-player` ships an ambient d.ts with no module exports, so `src/shaka.d.ts` declares the narrow surface we call and both `packages/player/tsconfig.json` and `apps/web/tsconfig.json` map the bare specifier to it via `paths`. Remove that mapping and typecheck fails with TS2306.

## `@repo/sources`, `@repo/iptv`

Types only. Contract in [[Player-and-Sources]].

## Tooling packages

- `@repo/eslint-config` — `base`, `next-js`, `react-internal`. ESLint 10 flat config.
- `@repo/typescript-config` — `base`, `nextjs`, `react-library`.

## Version pins that matter

| Package | Version | Why pinned |
|---|---|---|
| `next` | 14.2.15 | see [[ADR-0002-nextjs14-app-router]] |
| `react` | 18.3.1 | Next 14 peer |
| `prisma` / `@prisma/client` | 5.22.0 | see [[ADR-0005-prisma-postgres]] |
| `next-auth` + `@auth/prisma-adapter` | 5.0.0-beta.25 | see [[ADR-0003-nextauth-v5-jwt]] |
| `eslint` | 10.9.1 | see [[ADR-0007-eslint10-and-toolchain-pins]] |
| `typescript` | 5.7.3 | |
| `hls.js` | 1.5.14 | [[ADR-0006-custom-player-hls-shaka]] |
| `shaka-player` | 4.7.0 | same |
| `tailwindcss` | 3.4 | v4 changes the config model; not worth the churn mid-build |
