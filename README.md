# Watched.cx Clone

A full-featured streaming platform clone with Movies, TV Shows, Anime, and Live TV (IPTV) support.

## Architecture

```
champagnestream/
├── apps/
│   ├── web/              # Next.js 14 (App Router) - Frontend
│   ├── api/              # FastAPI - Source resolution, Debrid, Embeds
│   ├── catalog-svc/      # Go - TMDB/AniList sync, catalog API
│   ├── iptv-svc/         # Go - M3U/EPG/Xtream parsing
│   └── worker/           # BullMQ - Background jobs
├── packages/
│   ├── ui/               # shadcn/ui + custom components
│   ├── player/           # Video player (hls.js + Shaka)
│   ├── catalog/          # TMDB/AniList clients
│   ├── iptv/             # M3U/EPG/Xtream parsers
│   ├── sources/          # Stremio/Debrid/Embed resolvers
│   ├── auth/             # NextAuth.js v5 + JWT
│   ├── db/               # Prisma + PostgreSQL
│   └── shared/           # Types, utils, constants
```

## Quick Start

### Prerequisites

- Node.js 22.23.4+
- pnpm 11+
- Docker & Docker Compose
- PostgreSQL (via Docker)
- Redis (via Docker)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Start infrastructure
docker-compose up -d

# 3. Copy environment
cp .env.example .env
# Edit .env with your keys

# 4. Setup database
pnpm --filter @repo/db db:generate
pnpm --filter @repo/db db:push
pnpm --filter @repo/db db:seed

# 5. Start development
pnpm dev
```

### Required Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_SECRET` | 32+ char secret for JWT |
| `TMDB_API_KEY` | TMDB API key (v3) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret |
| `GITHUB_CLIENT_ID` | GitHub OAuth client ID |
| `GITHUB_CLIENT_SECRET` | GitHub OAuth secret |
| `DISCORD_CLIENT_ID` | Discord OAuth client ID |
| `DISCORD_CLIENT_SECRET` | Discord OAuth secret |

## Features

- **Movies/TV/Anime Catalog** - TMDB + AniList integration
- **Live TV (IPTV)** - M3U, Xtream Codes, EPG (XMLTV)
- **Video Player** - HLS (hls.js) + DASH (Shaka Player) + Widevine DRM
- **Source Resolution** - Stremio addons, Debrid (RD/AD/PM), Embed extractors
- **Auth** - Email/password + OAuth (Google, GitHub, Discord)
- **User Features** - Favorites, History, Continue Watching, Watch Together
- **Admin** - Source management, User management, Analytics

## Development

```bash
# Run all dev servers
pnpm dev

# Run specific app
pnpm --filter web dev
pnpm --filter api dev

# Database commands
pnpm --filter @repo/db db:studio
pnpm --filter @repo/db db:migrate

# Lint & Typecheck
pnpm lint
pnpm check-types

# Build
pnpm build
```

## Deployment

- **Frontend**: Vercel (Next.js)
- **API Services**: Fly.io / Railway
- **Database**: Neon / Supabase / Managed PostgreSQL
- **Cache**: Upstash Redis
- **CDN/Edge**: Cloudflare (WAF, Turnstile, Cache)

## License

MIT