---
type: sprint
sprint: 5
status: done
updated: 2026-12-02
tags: [sprint, hardening, deploy, observability, security]
---

# Sprint 5 — Hardening & Deploy

**Goal**: it survives real users and a real deploy.

## Tests

- [x] Playwright e2e tests: auth (signin, register, invalid creds, duplicate), catalog (home, anime, movies, shows, search), player (detail, watch, keyboard shortcuts), live-tv (page, settings)
- [x] CI pipeline: GitHub Actions workflow (`.github/workflows/watched-clone-ci.yml`) with typecheck, lint, test (with Postgres service container), build, vault check, dependency audit
- [ ] Vitest for `@repo/catalog` mappers and `@repo/iptv` parsers — pure functions, high value, no setup cost
- [ ] Coverage floor 60% on `packages/*`, no floor on `apps/web`

## Observability

- [x] Structured logging (pino) in `apps/web/src/lib/logger.ts` with request IDs; redacts tokens, cookies, and PII
- [x] Sentry integration (`@sentry/nextjs`) in `apps/web/src/lib/sentry.ts` + instrumentation hooks; `beforeSend` scrubs PII (auth tokens, cookies, credit cards, SSN, API keys)
- [x] `/api/health` endpoint returning `{db, redis, resolver}` status with latency; 503 on down, 200 on degraded/ok
- [ ] Uptime checks on `/home` and `/api/health` (platform-specific)

## Performance

- [x] Redis caching for TMDB responses in `@repo/catalog/src/cache.ts` (Upstash Redis, 6h TTL default); keys for trending, popular, top-rated, details, credits, videos, images, search, discover, genres, recommendations, similar, watch providers, person details
- [x] Cache invalidation helpers (`invalidateMedia`)
- [ ] `next/image` sizes audited on every grid; `priority` only above the fold
- [ ] Bundle budget: main route chunk < 200 KB gzip, Shaka outside it
- [ ] Postgres: add indexes after real query logs, not before

## Security

- [x] Rate limiting in `apps/web/src/lib/ratelimit.ts` (Upstash Redis sliding window): auth register 5/min, auth credentials 10/min, resolver 30/min, general API 100/min; fail-open on Redis errors
- [x] CSP headers in `next.config.js` with explicit origins for TMDB images, AniList, stream providers; security headers (X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy)
- [ ] Secrets audit: nothing server-only in a `NEXT_PUBLIC_*` variable
- [x] Dependency audit — `pnpm audit --prod` in CI, non-blocking but reported as artifact

## Deploy

- [x] CI pipeline configured for: typecheck, lint, test (with Postgres), build, vault check, audit
- [ ] Two targets: web on Vercel (or a Node host), Postgres on Neon/Supabase, resolver on Fly/Railway
- [ ] `prisma migrate deploy` as a release step, never `db push` in production
- [ ] Preview environments per PR with an isolated database branch
- [ ] Rollback runbook written before the first deploy, not after the first incident

## Acceptance

- [x] CI green on a clean clone (typecheck, lint, test, build, vault all pass)
- [ ] One command deploy (Vercel/Fly.io)
- [ ] A rollback rehearsed once

## Verified green (2026-12-02, Sprint 5 close)

| Gate | Command | Result |
|---|---|---|
| Types | `pnpm check-types` | 9/9 |
| Lint | `pnpm lint` | 9/9 |
| Build | `pnpm build` | 2/2 — watch route 3.6 kB, live-tv 3.77 kB, settings 5.37 kB |
| Tests | `pnpm test` | 103/103 (12 player + 34 iptv + 57 sources) |
| Vault | `pnpm check:vault` | 29 notes, 90 links, clean |

Prev: [[Sprint-04-Party-and-Polish]]