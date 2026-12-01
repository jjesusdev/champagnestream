---
type: ops
status: active
updated: 2026-12-01
tags: [ops, env]
---

# Environment variables

Canonical list: `.env.example`. Live values: `.env` (gitignored).

## The four-copy trap

`.env` must exist in **four** places on this machine:

```
watched-clone/.env                 # root, used by turbo scripts
watched-clone/apps/web/.env        # Next.js reads only from the app dir
watched-clone/apps/docs/.env       # same
watched-clone/packages/db/.env     # Prisma CLI reads relative to the schema
```

Changing a secret in one place and not the others produces failures that look like code bugs.

## Required

| Variable | Read by | Without it |
|---|---|---|
| `DATABASE_URL` | Prisma, `@repo/db` | every DB call throws; CLI refuses to validate |
| `NEXTAUTH_SECRET` | NextAuth | production throws `Configuration`; dev warns |
| `NEXTAUTH_URL` | NextAuth | callback URLs point at the wrong origin |

`DATABASE_URL` must use `127.0.0.1`, not `localhost` — see [[Environment-and-Gotchas]] §2.

## Optional, degrades gracefully

| Variable | Effect when absent |
|---|---|
| `TMDB_API_KEY` | `/home`, `/movies`, `/shows`, `/anime`, `/search`, `/browse/*` render empty states. No crash — `server-catalog.ts` guards on the key. |
| `NEXT_PUBLIC_TMDB_API_KEY` | same; only needed if a client component ever hits TMDB directly (it should not) |
| `GOOGLE_CLIENT_ID` / `_SECRET` | Google provider not registered |
| `GITHUB_CLIENT_ID` / `_SECRET` | GitHub provider not registered |
| `DISCORD_CLIENT_ID` / `_SECRET` | Discord provider not registered |
| `REDIS_URL` | nothing consumes it yet (Sprint 3) |
| `REAL_DEBRID_*`, `ALLDEBRID_*`, `PREMIUMIZE_*` | debrid resolution unavailable (Sprint 3) |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | no analytics |
| `NEXT_PUBLIC_APP_URL` | falls back to `NEXTAUTH_URL` |

Providers register **only when both** id and secret are present — a half-configured provider is treated as absent on purpose.

## Generating a secret

```bash
openssl rand -base64 32
```

## Rules

1. Nothing server-only gets a `NEXT_PUBLIC_` prefix. TMDB key, debrid tokens, and the auth secret are server-side.
2. Rotating `NEXTAUTH_SECRET` invalidates every session. Expected, not a bug.
3. CI uses its own values — see `.github/workflows/watched-clone-ci.yml`. `NEXTAUTH_SECRET` there is a dummy and must never be reused.

See [[Commands]] for the commands that consume these.
