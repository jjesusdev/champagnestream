---
type: decision
adr: 3
status: accepted
date: 2026-12-01
tags: [adr, auth]
---

# ADR-0003 — NextAuth v5 with JWT sessions

## Context
Needs: credentials login, three OAuth providers, a session readable in Server Components, role and plan claims available everywhere without a database round-trip per request.

## Decision
NextAuth **v5 (beta.25)** with the Prisma adapter, **JWT strategy**, custom cookie `watched.session-token`, and module augmentation so `session.user` carries `id`, `role`, `plan`, `emailVerified`.

## Consequences
- Server Components read `await auth()` with no DB call — the token is decoded from the cookie.
- Role/plan changes are not reflected until the token rotates (default 30 days). Acceptable for a plan field, not acceptable for a ban. Fix path: `updateAge` tuning or a `session()` refresh that re-reads the user.
- The `Session` model stays in the schema for adapter compatibility even though it is unused. Removing it breaks the adapter's type expectations.
- Beta means the config surface can move. `packages/auth/src/config.ts` is the only file that would need touching.

## Rejected
- **Database sessions** — a DB query on every authenticated request, for data that changes rarely.
- **Custom JWT + cookie handling** — this is a solved problem; hand-rolling it means owning CSRF, rotation, and provider flows.
- **Clerk / Auth0** — external dependency and cost for a project that already owns its database.
