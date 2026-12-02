---
type: state
status: active
updated: 2026-12-02
sprint_current: 6
sprint_last_closed: 5
tags: [state, handoff, champagnestream, auth, turnstile, password-reset, deploy-pending]
---

# Session state

**Rewritten every session. Never appended.** If you are an agent starting cold: this note plus [[Environment-and-Gotchas]] is enough to act.

## Where the project stands

The project lives in `/home/champagnejesus/proyectos/champagnestream` (monorepo,
remote `github.com/jjesusdev/champagnestream`). It is a Turborepo + pnpm
workspace. `portafolio/` is an unrelated Next.js project — do not edit it.

- Sprint 1 (Foundation) **closed** — [[Sprint-01-Foundation]].
- Sprint 2 (Catalog & Player) **closed 2026-12-01** — [[Sprint-02-Catalog-and-Player]].
- Sprint 3 (IPTV & Sources) **closed 2026-12-01** — [[Sprint-03-IPTV-and-Sources]].
- Sprint 4 (Source Wiring, Live TV & Settings) **closed 2026-12-02** — [[Sprint-04-Party-and-Polish]].
- Sprint 5 (Hardening & Deploy) **closed 2026-12-02** — [[Sprint-05-Hardening-and-Deploy]].
- Sprint 6 (Watch Parties, Auth Completion & Deploy) **code complete, deploy pending** — [[Sprint-06-Watch-Party-Auth-Deploy]].

## What Sprint 6 delivered

- Watch parties: Socket.IO server (`apps/web/src/lib/party/server.ts`), host
  heartbeat, drift correction, join by code, public listing, resync, host transfer.
- Auth: Credentials + Google/GitHub/Discord providers, JWT sessions, Prisma
  adapter, `registerUser`, `updatePassword`.
- Password reset: single-use `VerificationToken` rows (1h TTL),
  `requestPasswordReset` / `resetPassword` in `@repo/auth`, routes
  `/api/auth/forgot-password` + `/api/auth/reset-password`, pages under
  `/auth/forgot-password` and `/auth/reset-password`. Delivery goes through
  Resend (`packages/auth/src/email.ts`, no extra dependency); without
  `RESEND_API_KEY`/`EMAIL_FROM` the link is logged in development and production
  logs an error instead of sending.
- Turnstile: `apps/web/src/lib/turnstile.ts`, enforced in `POST /api/auth/register`
  when `TURNSTILE_SECRET_KEY` is set; widget in the register page when
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` is set.
- CI workflow, pino logging, Sentry, `/api/health`, rate limiting, CSP.

Verified end-to-end against a real Postgres on 2026-12-02: register → forgot →
reset → token reuse rejected → old password fails → new password signs in;
Turnstile missing token and failing token both return 400.

## Verified green (2026-12-02, Sprint 6)

| Gate | Command | Result |
|---|---|---|
| Install | `pnpm install` | clean |
| Types | `pnpm check-types` | 9/9 |
| Lint | `pnpm lint` | 9/9 |
| Build | `pnpm build` | 2/2 — `/auth/register` 4.54 kB, `/auth/reset-password` 3.03 kB, shared JS 87.3 kB |
| Tests | `pnpm test` | 112/112 (12 player + 34 iptv + 57 sources + 9 auth) |
| Vault | `pnpm check:vault` | clean |

## Known gaps (not hidden)

1. **Email credentials**: the Resend integration is complete and unit-tested, but
   `RESEND_API_KEY` and `EMAIL_FROM` are empty. Create a Resend account, verify a
   domain (or use `onboarding@resend.dev` for testing) and set both variables.
   `/api/health` reports `email: not_configured` until then.
2. **OAuth credentials**: Google is configured locally. GitHub and Discord are
   wired but have no client IDs.
3. **Turnstile keys**: not obtained yet; the check is skipped while the secret is
   unset, so registration is not captcha-protected until it is.
4. **Deploy**: no Vercel project, no hosted database, no custom domain yet.
5. **UI polish**: loading skeletons, error boundaries, accessibility pass and
   Lighthouse work remain.
6. **Middleware**: route protection is per-page `auth()`; no `middleware.ts`.

## Next action

1. Create a Resend account and set `RESEND_API_KEY` + `EMAIL_FROM` (local and Vercel).
2. Provision hosted Postgres (Neon/Supabase) and Upstash Redis.
3. Import the GitHub repo into Vercel, set env vars, deploy, check `/api/health`.
4. UI polish + Lighthouse pass.
