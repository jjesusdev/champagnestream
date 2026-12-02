---
type: sprint
sprint: 6
status: done
updated: 2026-12-02
tags: [sprint, watch-party, auth, ui, deploy, hardening]
---

# Sprint 6 — Watch Parties, Auth Completion & Production Deploy

**Goal**: Watch parties work, OAuth is real, the surface is polished, and the app deploys to production.

## Watch Parties

Models `Party` and `PartyParticipant` exist. Need WebSocket server for real-time sync.

- [x] WebSocket server (Socket.IO) in `apps/web/src/lib/party/server.ts` with heartbeat, drift detection, host transfer
- [x] `Party.currentTime` + `isPlaying` as single source of truth; host broadcasts heartbeat every 2s, guests correct when drift > 1.5s
- [x] Join by code, optional `password`, `maxUsers` cap enforced server-side
- [x] `PartyParticipant.isSynced` tracking; resync button in client hook
- [x] Public party listing (`isPublic`)
- [x] API routes: `POST/GET /api/parties`, `POST /api/parties/[id]/join`, `PATCH /api/parties/[id]/state`, `POST /api/parties/[id]/leave`, `DELETE /api/parties/[id]`
- [x] Client hook `useParty` in `apps/web/src/lib/party/client.ts` with Socket.IO client
- **Accept**: two browsers, pause on host → guest pauses within 2s; late joiner lands at right timestamp

## Auth Completion

- [~] Wire real OAuth apps: Google is configured and working. GitHub and Discord are wired in `packages/auth/src/config.ts` but have no credentials yet (deferred). "Existing email + OAuth" linking uses the Prisma adapter + `signIn` guard.
- [x] Password reset: `VerificationToken` + single-use 1h tokens (`requestPasswordReset` / `resetPassword` in `@repo/auth`), API routes `/api/auth/forgot-password` and `/api/auth/reset-password`, pages `/auth/forgot-password` and `/auth/reset-password`. Email delivery via Resend (`packages/auth/src/email.ts`); the API key still has to be provisioned.
- [x] Turnstile on register — verified server-side in `POST /api/auth/register` (`apps/web/src/lib/turnstile.ts`), enforced when `TURNSTILE_SECRET_KEY` is set; widget renders when `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set
- [x] Rate-limit `POST /api/auth/register` (5/min/IP) and credentials attempts (10/min/IP) — implemented in `lib/ratelimit.ts`
- [ ] Middleware for `/profile`, `/settings`, `/browse/*/watch` — keep per-page `auth()` guard as real check

## UI Polish

- [ ] Loading skeletons matching card dimensions; no layout shift
- [ ] Empty states with reason and action, not just grey box
- [ ] Error boundaries per route segment
- [ ] Accessibility pass: focus rings, `aria-label` on icon buttons, real `<button>` elements, skip link
- [ ] `metadataBase` in root layout metadata
- [ ] Lighthouse ≥ 90 on `/home` and `/movies` (mobile)

## Deploy & Operations

- [ ] Deploy targets: web on Vercel, Postgres on Neon, Redis on Upstash
- [ ] `prisma migrate deploy` as release step, never `db push` in production
- [ ] Preview environments per PR with isolated database branch (Neon branching)
- [ ] Rollback runbook written before first deploy
- [ ] Custom domain + Cloudflare (WAF, Turnstile, cache rules)
- [ ] Load test with k6 (1000 concurrent users, playback start < 3s)
- [ ] Sentry integration verified in staging
- [ ] Docs: README, API docs (OpenAPI), architecture diagram

## Acceptance

- [x] CI green on clean clone (typecheck, lint, test, build, vault)
- [ ] One-command deploy to staging
- [ ] Rollback rehearsed once
- [ ] Two browsers: host pauses → guest pauses within 2s; late joiner at correct timestamp

Prev: [[Sprint-05-Hardening-and-Deploy]]