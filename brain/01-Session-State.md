---
type: state
status: active
updated: 2026-12-01
sprint_current: 3
sprint_last_closed: 2
tags: [state, handoff]
---

# Session state

**Rewritten every session. Never appended.** If you are an agent starting cold: this note plus [[Environment-and-Gotchas]] is enough to act.

## Where the project stands

- Sprint 1 (Foundation) **closed** — [[Sprint-01-Foundation]].
- Sprint 2 (Catalog & Player) **closed 2026-12-01** — [[Sprint-02-Catalog-and-Player]]. Catalog pages, infinite scroll, player with quality/volume, real progress sync, detail depth.
- Sprint 3 (IPTV & Sources) **next**. The one thing Sprint 2 could not close is the source resolver: the watch page still plays public demo streams. That was always Sprint 3 scope.

## Verified green (2026-12-01, Sprint 2 close)

| Gate | Command | Result |
|---|---|---|
| Types | `pnpm check-types` | 9/9 |
| Lint | `pnpm lint` | 9/9 |
| Build | `pnpm build` | 2/2 — watch route 3.54 kB first load |
| Tests | `pnpm test` | 12/12 (`@repo/player` protocol helpers) |
| `/anime` | `curl :3000/anime` | 200, "Load more" present, AniList covers |
| `/movies`, `/shows` | `curl` | 200 (empty state — no TMDB key) |
| `/home` signed in | `curl` with session cookie | 200, 2 real Continue Watching cards from `WatchHistory` |
| `/browse/anime/anilist-21` | `curl` | 200, "Streaming episodes", E1..E50, "Official stream" links |
| `/browse/movie/693134/watch` | `curl` | 200, `<video>` + demo HLS + volume + subtitle `<track>`s |
| `/subs/demo.en.vtt` | `curl` | 200, WebVTT served from `public/` |
| `GET /api/catalog/anime?page=2` | `curl` | 200, 24 items, `totalPages 208`, `hasMore true` |
| `GET /api/catalog/nope` | `curl` | 404 |
| Progress write | `POST /api/history` | 200, upsert, `completed` at ≥0.95 |
| Vault | `pnpm check:vault` | 28 notes, 84 links, clean |

## Next action

Sprint 3, first task: `GET /api/streams/[type]/[id]` returning `StreamSource[]`, plus the provider interface behind it. Target: Stremio addon protocol and a real debrid stub, with `apps/web/src/lib/demo-stream.ts` deleted once wired. Read [[Sprint-03-IPTV-and-Sources]] first.

## Open threads

- **Postgres is ephemeral.** `/tmp/opencode/pg` gets swept. `P1001` means rebuild, not a config bug — recipe in [[Environment-and-Gotchas]] §2 → §2b.
- **No TMDB key.** `/movies`, `/shows`, `/home` rows and `/search` render honest empty states; only `/anime` works keyless. Everything TMDB-side is unverified against real payloads — the season/episode path in particular has never seen a live response.
- **No source resolver.** Demo streams only. Sprint 3.
- **AniList has no episode numbers.** They are parsed from `streamingEpisodes[].title` (`/episode\s*(\d+)/i`), falling back to list position. If a show ships titles without numbers, ordering is the list order, which AniList returns newest-first on some IDs. Watch for that.
- **OAuth untested** — no client IDs.
- **Google Fonts blocked** in this sandbox. Cosmetic.

## First ten minutes of a new session

```bash
export PATH="/home/champagnejesus/node-v22.23.4-linux-x64/bin:$PATH"
cd /home/champagnejesus/proyectos/portafolio/watched-clone
pnpm install
# Postgres: Environment-and-Gotchas §2 (check pg_isready first)
pnpm --filter @repo/db db:generate
pnpm --filter web dev
```

Stuck port: `fuser -k 3000/tcp`. Never `pkill -f "next dev"`. Never `pnpm build` while `next dev` is live.
