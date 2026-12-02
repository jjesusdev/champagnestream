# champagnestream

A streaming platform: Movies, TV Shows, Anime and Live TV (IPTV), with watch
parties, source resolution and a full auth stack.

## Architecture

```
champagnestream/
├── apps/
│   ├── web/              # Next.js 14 (App Router) — the product
│   └── docs/             # Next.js docs site
├── packages/
│   ├── ui/               # shadcn/ui + custom components
│   ├── player/           # Video player (hls.js + Shaka)
│   ├── catalog/          # TMDB/AniList clients
│   ├── iptv/             # M3U/EPG/Xtream parsers
│   ├── sources/          # Stremio/Debrid/Embed resolvers
│   ├── auth/             # NextAuth.js v5 + JWT + password reset
│   ├── db/               # Prisma + PostgreSQL
│   ├── eslint-config/    # Shared ESLint config
│   └── typescript-config/# Shared tsconfig
└── brain/                # Project vault: decisions, sprints, ops notes
```

Everything is TypeScript. `apps/web` imports the packages as source
(`main: ./src/index.ts`), so there is no separate package build step.

## Quick Start

### Prerequisites

- Node.js 22.23.4+
- pnpm 11+
- PostgreSQL 16+ (local, Docker, or hosted)

### Setup

```bash
pnpm install

cp .env.example .env
# Fill in DATABASE_URL, NEXTAUTH_SECRET, OAuth keys, TMDB_API_KEY

pnpm --filter @repo/db db:generate
pnpm --filter @repo/db db:push
pnpm --filter @repo/db db:seed

pnpm dev
```

`docker-compose.yml` starts Postgres and Redis if Docker is available. On a
machine without Docker, `brain/scripts/dev-postgres.sh` runs a user-space
PostgreSQL (see `brain/05-Ops/Environment-and-Gotchas.md`).

### Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string (use `127.0.0.1`, not `localhost`) |
| `NEXTAUTH_SECRET` | 32+ char secret for JWT sessions |
| `NEXTAUTH_URL` | Public base URL, e.g. `http://localhost:3000` |
| `TMDB_API_KEY` | TMDB API key (v3) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth (optional) |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Discord OAuth (optional) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile on register (optional) |
| `REDIS_URL` | Redis for cache/rate limiting (optional) |

## Auth

- **Credentials**: email + password, bcrypt hashes, 8 char minimum.
- **OAuth**: Google (configured), GitHub and Discord (wired, need credentials).
- **Password reset**: `/auth/forgot-password` → single-use token in
  `VerificationToken` (1 hour TTL) → `/auth/reset-password?token=…`.
  No email transport is configured yet, so outside production the reset token is
  returned by `POST /api/auth/forgot-password` for testing. Set
  `AUTH_EXPOSE_RESET_TOKEN=true` to expose it in production too (not recommended).
- **Turnstile**: enforced server-side in `POST /api/auth/register` whenever
  `TURNSTILE_SECRET_KEY` is set. Without it the check is skipped, so local dev
  needs no Cloudflare account.

## Features

- **Movies/TV/Anime catalog** — TMDB + AniList integration
- **Live TV (IPTV)** — M3U, Xtream Codes, EPG (XMLTV)
- **Video player** — HLS (hls.js) + DASH (Shaka Player)
- **Source resolution** — Stremio addons, Debrid (RD/AD/PM), embed extractors
- **Watch parties** — Socket.IO room state, host heartbeat, drift correction
- **User features** — favorites, history, continue watching, settings

## Development

```bash
pnpm dev                      # all apps
pnpm --filter web dev         # web only

pnpm check-types
pnpm lint
pnpm test
pnpm build
pnpm check:vault              # brain/ vault integrity
```

## Deployment

- **Web**: Vercel
- **Database**: Neon / Supabase / any managed PostgreSQL
- **Cache**: Upstash Redis
- **CDN/Edge**: Cloudflare

Run `prisma migrate deploy` as the release step in production — never `db push`.

## License

MIT
