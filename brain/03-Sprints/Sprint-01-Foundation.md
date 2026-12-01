---
type: sprint
sprint: 1
status: done
updated: 2026-12-01
started: 2026-11-30
closed: 2026-12-01
tags: [sprint, foundation]
---

# Sprint 1 — Foundation

**Goal**: a running monorepo with working auth, TMDB catalog, and base UI.

**Status: CLOSED 2026-12-01.** Do not re-verify unless something in the tree changed; the evidence below was taken against a live database and a live server.

## Delivered

| Task | Result |
|---|---|
| Turborepo + pnpm workspace scaffold | 11 workspace projects |
| `turbo.json` + root scripts | build, dev, lint, check-types, db:* |
| Next.js 14 App Router + Tailwind + shadcn-style UI | 17 routes emitted |
| Prisma schema + Postgres | 15 models, 7 enums |
| Baseline migration `0_init` | 379 lines, applied to PG 19 |
| Seed script | demo user + IPTV source + 2 channels + 2 EPG events |
| NextAuth v5 (credentials + 3 OAuth providers) | credentials proven, OAuth wired |
| `@repo/catalog` TMDB client | search, discover, details, images, credits, videos |
| Layout + routing | Header, Footer, Providers, 8 top-level routes |
| RSC home feed | hero + continue watching + 4 rows |
| CI workflow | `.github/workflows/watched-clone-ci.yml` at the git root |

## Evidence

```
pnpm check-types   → 9/9 successful
pnpm lint          → 9/9 successful
pnpm build         → 2/2 successful, 16 static pages + routes
prisma migrate deploy → 0_init applied
db:seed            → user=demo@watched.local, channels=2
psql counts        → users=2 channels=2 epg=2 history=1
```

Runtime, against a live Postgres and dev server on :3000:

| Check | Result |
|---|---|
| `POST /api/auth/register` | `201` + user JSON |
| duplicate register | `409` "Email already registered" |
| credentials callback | `302`, cookie `watched.session-token` |
| `GET /api/auth/session` | `{id, role:"ADMIN", plan:"PREMIUM"}` for seed user |
| `/profile` with cookie | `200`, renders "Demo User" |
| wrong password | `302` → `/auth/signin?error=CredentialsSignin` |
| `/` | `307` → `/home` |
| `/movies` `/shows` `/anime` `/live-tv` `/search?q=dune` | `200` |

## What was fixed along the way (do not regress)

1. **TS2742 on every component.** `declaration: false` + `declarationMap: false` in `apps/web`, `apps/docs`, `packages/auth` tsconfigs, because packages are consumed as TS source. See [[ADR-0004-packages-as-ts-source]].
2. **ESLint 9.20 vs `no-unassigned-vars`.** `@repo/eslint-config` is on 10.9.1 and depends on rules that 9.20 lacks. Every package pinned to 10.9.1. See [[ADR-0007-eslint10-and-toolchain-pins]].
3. **`@repo/ui` export map.** Subpath exports `./components/*` plus a root `.` export; internal packages must import from the root or a declared subpath, never a file path.
4. **Scaffold collision.** The Turborepo starter's `apps/web/app/` was removed; real app lives in `apps/web/src/app/`.
5. **No Docker, no system Postgres.** Solved with portable binaries — recipe in [[Environment-and-Gotchas]].

## Explicitly deferred, with owner sprint

- OAuth end-to-end → needs real client IDs, [[Sprint-04-Party-and-Polish]]
- AniList mapping → [[Sprint-02-Catalog-and-Player]]
- Player, sources, IPTV implementations → [[Sprint-02-Catalog-and-Player]], [[Sprint-03-IPTV-and-Sources]]
- Redis and queue worker → [[Sprint-03-IPTV-and-Sources]]

Next: [[Sprint-02-Catalog-and-Player]].
