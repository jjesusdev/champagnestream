---
type: state
status: active
updated: 2026-12-01
sprint_current: 2
sprint_last_closed: 1
tags: [state, handoff]
---

# Session state

**Rewritten every session. Never appended.** If you are an agent starting cold: this note plus [[Environment-and-Gotchas]] is enough to act.

## Where the project stands

- Sprint 1 (Foundation) **closed** — evidence in [[Sprint-01-Foundation]].
- Sprint 2 (Catalog & Player) **in progress**. Done: AniList feed, detail pages for anime, player engines, watch page, progress sync. Not done: infinite scroll, real source resolver, cast/trailer/episodes on detail.
- Nothing committed until this session; a scoped commit now exists for `watched-clone/`, `PLAN.md`, `SPEC.md`, `.github/`, and the recon artifacts. Root `AGENTS.md`, `package.json`, `package-lock.json`, `.gitignore` were left untouched on purpose.

## Verified green (2026-12-01, after Sprint 2 work)

| Gate | Command | Result |
|---|---|---|
| Types | `pnpm check-types` | 9/9 |
| Lint | `pnpm lint` | 9/9 |
| Build | `pnpm build` | 2/2 — watch route 2.33 kB first load (hls/shaka stay dynamic) |
| `/anime` live | `curl :3000/anime` | 200, real AniList covers from `s4.anilist.co` |
| `/browse/anime/anilist-21` | `curl` | 200, "One Piece" + episode count |
| `/browse/movie/693134/watch` | `curl` | 200, `<video>` + demo HLS source |
| Progress write | `POST /api/history` | 200, `progress 0.2`, row upserted |
| Completion threshold | `590/600` | `progress 0.983`, `completed = true` |
| Auth guard | unauthenticated POST | 401 |
| Vault | `pnpm check:vault` | clean |

## Next action

Sprint 2, task 2: infinite scroll catalog. `@tanstack/react-virtual` is **not** installed yet; `@tanstack/react-query` already is. Build `GET /api/catalog/[kind]` first — the hook needs a page endpoint.

## Open threads

- **Postgres is ephemeral and `/tmp` gets swept.** The whole `/tmp/opencode/pg` tree vanished mid-session. Rebuild takes ~2 minutes; recipe in [[Environment-and-Gotchas]]. If `P1001` appears, this is why — not a config bug.
- **No TMDB key.** `/movies`, `/shows`, `/home`, `/search` still render empty states. `/anime` works because AniList needs no key.
- **No source resolver.** The watch page plays public demo streams (`demo-stream.ts`). Real Stremio/debrid/embed resolution is Sprint 3.
- **Cast / trailer / episode list on detail pages** not built yet.
- **Google Fonts blocked** in this sandbox — `next/font` logs request failures at build/runtime. Cosmetic; fonts fall back.
- **OAuth untested** — no client IDs.

## First ten minutes of a new session

```bash
export PATH="/home/champagnejesus/node-v22.23.4-linux-x64/bin:$PATH"
cd /home/champagnejesus/proyectos/portafolio/watched-clone
pnpm install
# Postgres: Environment-and-Gotchas §2 (check pg_isready first)
pnpm --filter @repo/db db:generate
pnpm --filter web dev
```

Stuck port: `fuser -k 3000/tcp`. Never `pkill -f "next dev"`.

## Definition of done for Sprint 2

A real video plays from a **resolved** source (not the demo), progress persists and resumes, and catalog grids scroll infinitely.
