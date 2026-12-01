---
type: sprint
sprint: 5
status: planned
updated: 2026-12-01
tags: [sprint, hardening, deploy]
---

# Sprint 5 — Hardening & Deploy

**Goal**: it survives real users and a real deploy.

## Tests

- [ ] Vitest for `@repo/catalog` mappers and `@repo/iptv` parsers — pure functions, high value, no setup cost.
- [ ] Playwright: sign-in, browse → detail → play, progress resume, party join.
- [ ] One integration test against a real Postgres in CI (the service container is already configured).
- [ ] Coverage floor 60% on `packages/*`, no floor on `apps/web`.

## Observability

- [ ] Structured logging (pino) with request ids; redact tokens and cookies.
- [ ] Sentry on web + resolver, with `beforeSend` scrubbing PII.
- [ ] `/api/health` returning `{db, redis, resolver}` status; wire to the platform healthcheck.
- [ ] Uptime checks on `/home` and `/api/health`.

## Performance

- [ ] Cache TMDB responses in Redis with a 6–24 h TTL — the free API tier is 50 req/s and shared.
- [ ] `next/image` sizes audited on every grid; `priority` only above the fold.
- [ ] Bundle budget: main route chunk < 200 KB gzip, Shaka outside it.
- [ ] Postgres: add indexes after real query logs, not before. `WatchHistory` is already indexed on the paths that matter.

## Security

- [ ] Rate limiting at the edge for auth and resolver routes.
- [ ] CSP with explicit origins for TMDB images and stream providers.
- [ ] Secrets audit: nothing server-only in a `NEXT_PUBLIC_*` variable.
- [ ] Dependency audit — `pnpm audit` in CI, non-blocking but reported.

## Deploy

- [ ] Two targets: web on Vercel (or a Node host), Postgres on Neon/Supabase, resolver on Fly/Railway.
- [ ] `prisma migrate deploy` as a release step, never `db push` in production.
- [ ] Preview environments per PR with an isolated database branch.
- [ ] Rollback runbook written before the first deploy, not after the first incident.

## Acceptance

CI green on a clean clone, one command deploy, a rollback rehearsed once.

Prev: [[Sprint-04-Party-and-Polish]]
