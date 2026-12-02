# Watched.cx Clone — Technical Specification

**Generated from recon of https://watched.cx**  
**Date**: 2026-12-01  
**Recon data**: `recon-output/` (581 network requests, 5 JS bundles, anime-map.json, HAR)

---

## 1. Architecture Overview

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14 (App Router) + React Server Components (RSC) |
| **CDN/Edge** | `m.voltality.xyz` (Vercel/Cloudflare) — static assets, SSR |
| **Origin** | `watched.cx` — API, RSC payloads, dynamic routes |
| **Analytics** | Plausible/Umami (`/_r/script.js`, `/_r/track`) |
| **Protection** | Cloudflare Turnstile (challenge), ddos-guard, DDoS Guard |
| **Compression** | zstd (Content-Encoding) |
| **Fonts** | Self-hosted WOFF2 (3 families) |
| **Images** | TMDB CDN (`image.tmdb.org`) — w500, w1280, original |

**Key headers**: `x-opennext: 1` (OpenNext on Cloudflare/Vercel), `server: ddos-guard`, `cf-ray`

---

## 2. Routing & Pages

| Route | Type | Description |
|-------|------|-------------|
| `/` | Redirect | → `/home` |
| `/home` | RSC | Hero, continue watching, trending, categories |
| `/movies` | RSC | Movie catalog with filters, infinite scroll |
| `/shows` | RSC | TV show catalog |
| `/anime` | RSC | Anime catalog (uses anime-map.json) |
| `/live-tv` | RSC | IPTV channels, EPG, categories |
| `/movie/:id` | RSC | Movie detail + player |
| `/tv/:id` | RSC | Show detail + seasons/episodes + player |
| `/browse/movie/:id` | RSC | Alternative movie detail route |
| `/browse/tv/:id` | RSC | Alternative TV detail route |
| `/search` | RSC | Global search |
| `/settings` | Client | User settings, sources, debrid |
| `/profile` | Client | User profile, history, favorites |
| `/live` | RSC | Live TV channel player (embed) |

**RSC Pattern**: All catalog/detail pages use React Server Components with `_rsc` parameter for streaming payloads. Client-side navigation via Next.js router.

---

## 3. API Endpoints

### 3.1 Catalog API
```
GET /api/catalog/cam
```
- **Response**: JSON catalog data (movies, shows, anime, live)
- **Headers**: `cache-control: no-store`, `content-encoding: zstd`
- **Used by**: Home, Movies, Shows, Anime pages for initial data

### 3.2 Party/Watch Together
```
GET /api/party/public
```
- **Response**: Public party/watch-party data
- **Purpose**: Sync playback across users

### 3.3 Anime Mapping
```
GET /anime-map.json
```
- **Response**: Large JSON object (≈2MB)
- **Structure**: `{ "anilist_id": [type, tmdb_id, season, episode_offset] }`
- **Types**: `0=TV`, `1=Movie`, `2=OVA`, `3=Special`, `4=ONA`, `5=Music`, `6=Other`
- **Example**: `"107067": [0, 90999, 1, 0]` → AniList 107067 = TV show, TMDB 90999, season 1, offset 0
- **Cache**: `cache-control: public, max-age=0, must-revalidate`, `etag`, CF cached

### 3.4 Analytics (Plausible/Umami)
```
GET /_r/script.js?siteId=6a1d52bedba6
POST /_r/track
GET /_r/site/tracking-config/6a1d52bedba6
```

---

## 4. Data Models

### 4.1 Media Item (Catalog)
```typescript
interface MediaItem {
  id: string;              // TMDB ID (movie) or TV ID
  type: 'movie' | 'tv' | 'anime';
  title: string;
  originalTitle?: string;
  overview: string;
  posterPath: string;      // TMDB path (e.g., "/xBHvZcjRiWyobQ9kxBhO6B2dtRI.jpg")
  backdropPath?: string;
  releaseDate?: string;    // YYYY-MM-DD
  firstAirDate?: string;
  voteAverage: number;
  voteCount: number;
  genreIds: number[];
  adult: boolean;
  popularity: number;
  // Anime-specific
  anilistId?: number;
  season?: number;
  episodeOffset?: number;
}
```

### 4.2 Detail / Player Data
```typescript
interface MediaDetail extends MediaItem {
  // Movie
  runtime?: number;
  // TV/Anime
  numberOfSeasons?: number;
  numberOfEpisodes?: number;
  seasons?: Season[];
  // Sources
  sources: StreamSource[];
}

interface Season {
  seasonNumber: number;
  episodeCount: number;
  airDate: string;
  posterPath: string;
}

interface StreamSource {
  id: string;
  name: string;            // "Stremio", "Real-Debrid", "Torrentio", "Direct"
  type: 'debrid' | 'stremio' | 'torrent' | 'embed' | 'iptv';
  quality: '4k' | '1080p' | '720p' | 'sd';
  languages: string[];
  subtitles: SubtitleTrack[];
  url: string;             // Playable URL (HLS/DASH/MP4)
  requiresAuth: boolean;
}

interface SubtitleTrack {
  lang: string;
  label: string;
  url: string;             // VTT/SRT
  default: boolean;
}
```

### 4.3 IPTV Channel
```typescript
interface IPTVChannel {
  id: string;
  name: string;
  group: string;           // "Sports", "News", "Movies", "Kids", "Music"
  logo: string;            // URL
  tvgId: string;           // XMLTV ID
  tvgName: string;
  tvgLogo: string;
  tvgShift?: string;       // Timezone offset
  isLive: boolean;
  streamUrl: string;       // HLS/DASH
  // EPG
  currentProgram?: EPGEvent;
  nextProgram?: EPGEvent;
}

interface EPGEvent {
  channelId: string;
  title: string;
  description: string;
  start: number;           // Unix timestamp
  end: number;
  category?: string;
  icon?: string;
}
```

### 4.4 User / Auth
```typescript
interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  plan: 'free' | 'premium';
  debridAccounts: DebridAccount[];
  stremioAddons: string[]; // Manifest URLs
  favorites: string[];     // Media IDs
  history: WatchHistory[];
  settings: UserSettings;
}

interface DebridAccount {
  id: string;
  type: 'real-debrid' | 'alldebrid' | 'premiumize';
  token: string;           // Encrypted
  expiresAt: number;
}

interface WatchHistory {
  mediaId: string;
  mediaType: 'movie' | 'tv' | 'anime';
  episodeId?: string;
  progress: number;        // 0-1
  timestamp: number;
  completed: boolean;
}
```

---

## 5. Content Pipeline (How Watched.cx Works)

```
┌─────────────┐     ┌──────────────┐     ┌─────────────────┐
│   TMDB      │     │  AniList     │     │   IPTV Sources  │
│  (metadata) │     │  (anime map) │     │  (M3U/Xtream)   │
└──────┬──────┘     └──────┬───────┘     └────────┬────────┘
       │                   │                      │
       ▼                   ▼                      ▼
┌─────────────────────────────────────────────────────────────┐
│                    CATALOG AGGREGATION                       │
│  /api/catalog/cam  →  Unified catalog (movies, shows, anime) │
└─────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────┐
│                    SOURCE RESOLUTION                         │
│  User selects media → Query sources:                        │
│  • Stremio addons (manifest.json → streams)                 │
│  • Debrid (Real-Debrid/AllDebrid/Premiumize)                │
│  • Direct embeds (embed.su, vidhide, etc.)                  │
│  • Torrent → stream (via debrid)                            │
│  • IPTV: M3U parser + EPG (xmltv)                           │
└─────────────────────────────────────────────────────────────┘
       │
       ▼
┌─────────────────────────────────────────────────────────────┐
│                        PLAYER                                │
│  hls.js / Shaka Player → HLS/DASH → Subtitles + Multi-audio │
└─────────────────────────────────────────────────────────────┘
```

**Key insight**: Watched.cx **does not host content**. It aggregates metadata from TMDB/AniList and resolves playable streams from user-configured sources (Debrid, Stremio addons, IPTV).

---

## 6. Player Implementation

### 6.1 Stack (from bundle analysis)
- **Core**: `hls.js` (HLS) + `shaka-player` (DASH) — detected in chunk imports
- **Wrapper**: Custom React component (`/components/player/`)
- **Features**:
  - Quality selection (auto/manual)
  - Subtitle loading (VTT/SRT) + offset/sync
  - Audio track switching
  - Picture-in-Picture
  - Keyboard shortcuts
  - Continue watching (progress sync)
  - DRM: Widevine (via Shaka) — for premium sources

### 6.2 Player Props
```typescript
interface PlayerProps {
  sources: StreamSource[];
  subtitles: SubtitleTrack[];
  audioTracks: AudioTrack[];
  poster: string;
  title: string;
  onProgress: (progress: number, currentTime: number) => void;
  onEnded: () => void;
  onError: (error: Error) => void;
  resumeFrom?: number;    // Seconds
}
```

---

## 7. IPTV System

### 7.1 M3U Parser
```typescript
// Input: M3U playlist (user upload or bundled)
// Output: IPTVChannel[]
interface M3UEntry {
  name: string;
  url: string;
  tvgId: string;
  tvgName: string;
  tvgLogo: string;
  groupTitle: string;
  tvgShift?: string;
  httpReferrer?: string;
  userAgent?: string;
}
```

### 7.2 EPG (XMLTV)
```typescript
// Input: xmltv.xml.gz
// Output: EPGEvent[] per channel
// Update: Background job (cron) every 6-12h
```

### 7.3 Xtream Codes API (if supported)
```
GET /player_api.php?username=X&password=Y&action=get_live_categories
GET /player_api.php?username=X&password=Y&action=get_live_streams
GET /player_api.php?username=X&password=Y&action=get_short_epg&stream_id=Z
```

---

## 8. Frontend Stack

| Component | Library |
|-----------|---------|
| **Framework** | Next.js 14 (App Router, RSC) |
| **Styling** | Tailwind CSS + CSS Modules |
| **UI Primitives** | shadcn/ui (Radix) + custom |
| **State** | React Server Components + Client Components (Zustand/Jotai for client) |
| **Forms** | React Hook Form + Zod |
| **Player** | hls.js + Shaka Player wrapper |
| **Icons** | Lucide React |
| **Tooltips** | Floating UI |
| **Virtualization** | @tanstack/react-virtual (infinite scroll) |
| **Debounce** | lodash.debounce / use-debounce |

---

## 9. Backend / API (Recommended)

### 9.1 Option A: Next.js API Routes (Monolith)
```
/app/api/
├── catalog/cam/route.ts       → Catalog aggregation
├── catalog/search/route.ts    → Search
├── sources/
│   ├── stremio/route.ts       → Stremio addon proxy
│   ├── debrid/route.ts        → Debrid API proxy
│   ├── torrent/route.ts       → Torrent → magnet resolution
│   └── embed/route.ts         → Embed extractor
├── iptv/
│   ├── m3u/route.ts           → M3U parser + channel list
│   ├── epg/route.ts           → EPG parser + events
│   └── xtream/route.ts        → Xtream Codes proxy
├── auth/
│   ├── login/route.ts
│   ├── register/route.ts
│   ├── refresh/route.ts
│   └── debrid/route.ts        → OAuth for Debrid
└── user/
    ├── favorites/route.ts
    ├── history/route.ts
    └── settings/route.ts
```

### 9.2 Option B: Separate Backend (FastAPI/Go) — Recommended for Scale
```
services/
├── catalog-svc/       (Go)     → TMDB/AniList sync, search, catalog API
├── source-svc/        (Python) → Stremio, Debrid, Embed resolution
├── iptv-svc/          (Go)     → M3U/EPG/Xtream parsing, channel mgmt
├── auth-svc/          (Go)     → JWT, OAuth, user mgmt
├── player-svc/        (Node)   → Token signing, DRM license proxy
└── gateway/           (NGINX/Traefik) → Rate limit, auth, routing
```

**Database**: PostgreSQL (Prisma) + Redis (cache, sessions, queues)

---

## 10. Auth & Security

| Feature | Implementation |
|---------|----------------|
| **Auth** | JWT (access + refresh), HttpOnly cookies |
| **OAuth** | Google, GitHub, Discord (NextAuth.js) |
| **Debrid OAuth** | Real-Debrid, AllDebrid, Premiumize — token encryption (AES-GCM) |
| **Rate Limit** | Per-user (API), Per-IP (public) — Redis sliding window |
| **CORS** | Restricted to `watched.cx`, `*.watched.cx`, `*.voltality.xyz` |
| **CSP** | `upgrade-insecure-requests; frame-ancestors 'self' ...` |
| **Cloudflare** | Turnstile on auth forms, DDoS protection, zstd compression |
| **DRM** | Widevine license proxy (for premium sources) |

---

## 11. Deployment

### 11.1 Infrastructure
```
┌─────────────────────────────────────────────────────────────┐
│                      CLOUDFLARE                              │
│  DNS → WAF → Turnstile → Cache → Load Balancer               │
└─────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│  Next.js Web    │ │  API Gateway    │ │  Background     │
│  (Vercel/       │ │  (FastAPI/Go)   │ │  Workers        │
│   Cloudflare)   │ │  (Fly.io/Railway)│ │  (BullMQ/       │
└─────────────────┘ └─────────────────┘ │  Celery)        │
                                        └─────────────────┘
          │                   │                   │
          └───────────────────┼───────────────────┘
                              ▼
┌─────────────────────────────────────────────────────────────┐
│  PostgreSQL (Neon/Supabase/Managed) + Redis (Upstash)       │
└─────────────────────────────────────────────────────────────┘
```

### 11.2 Environment Variables
```bash
# Frontend
NEXT_PUBLIC_TMDB_API_KEY=
NEXT_PUBLIC_ANILIST_CLIENT_ID=
NEXT_PUBLIC_APP_URL=https://watched.cx

# Backend
DATABASE_URL=
REDIS_URL=
JWT_SECRET=
JWT_REFRESH_SECRET=

# OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=

# Debrid (encrypted storage)
REAL_DEBRID_CLIENT_ID=
REAL_DEBRID_CLIENT_SECRET=
ALLDEBRID_CLIENT_ID=
ALLDEBRID_CLIENT_SECRET=

# IPTV
IPTV_EPG_UPDATE_CRON="0 */6 * * *"

# Cloudflare
CLOUDFLARE_ZONE_ID=
CLOUDFLARE_API_TOKEN=

# Analytics
PLAUSIBLE_DOMAIN=watched.cx
PLAUSIBLE_API_HOST=https://plausible.io
```

---

## 12. Build Plan (Monorepo)

```
watched-clone/
├── apps/
│   ├── web/              # Next.js 14 (frontend)
│   ├── api/              # FastAPI (backend) — optional
│   └── worker/           # Background jobs (BullMQ)
├── packages/
│   ├── ui/               # shadcn/ui + custom components
│   ├── player/           # Video player wrapper (hls.js + Shaka)
│   ├── catalog/          # TMDB/AniList types & fetchers
│   ├── iptv/             # M3U/EPG/Xtream parsers
│   ├── sources/          # Stremio/Debrid/Embed resolvers
│   ├── auth/             # Auth types, JWT, OAuth
│   ├── db/               # Prisma schema + migrations
│   └── shared/           # Types, utils, constants
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
└── docker-compose.yml
```

### Sprint 1 (Week 1-2): Foundation
- [ ] Monorepo setup (Turborepo + pnpm)
- [ ] Next.js 14 + Tailwind + shadcn/ui
- [ ] Prisma schema (User, Media, Source, IPTV, History, Favorite)
- [ ] Auth (NextAuth.js: credentials + OAuth + JWT)
- [ ] TMDB integration (catalog, search, details, images)
- [ ] Basic layout: header, sidebar, footer, routing

### Sprint 2 (Week 3-4): Catalog & Player
- [ ] `/home`, `/movies`, `/shows`, `/anime` pages (RSC)
- [ ] Infinite scroll + virtualized grid
- [ ] Media detail pages (`/movie/:id`, `/tv/:id`)
- [ ] Player component (hls.js + Shaka wrapper)
- [ ] Subtitle/audio track selection
- [ ] Continue watching progress sync

### Sprint 3 (Week 5-6): Source Resolution
- [ ] Stremio addon system (manifest → streams)
- [ ] Debrid integration (Real-Debrid, AllDebrid, Premiumize)
- [ ] Embed extractors (vidhide, embed.su, etc.)
- [ ] Source selection UI in player
- [ ] Torrent → magnet → debrid flow

### Sprint 4 (Week 7-8): IPTV & Live TV
- [ ] M3U parser (user upload + bundled sources)
- [ ] EPG parser (XMLTV)
- [ ] Channel grid with EPG (`/live-tv`)
- [ ] Live player with timeshift/catch-up
- [ ] Xtream Codes API support (optional)

### Sprint 5 (Week 9-10): Polish & Scale
- [ ] User settings (sources, debrid, appearance)
- [ ] Search (global, debounced, highlights)
- [ ] Favorites, history, watchlist
- [ ] Party/watch-together (WebRTC sync)
- [ ] Admin panel (source management, user mgmt)
- [ ] Rate limiting, caching, monitoring
- [ ] Deploy to staging → production

---

## 13. Key Technical Decisions

| Decision | Rationale |
|----------|-----------|
| **Next.js RSC** | SEO, streaming payloads, reduced client JS, matches watched.cx |
| **hls.js + Shaka** | Industry standard, Widevine support, no license cost |
| **Prisma + PostgreSQL** | Type-safe, migrations, relations, managed options |
| **Turborepo** | Fast builds, caching, shared packages, scalable |
| **Separate API (FastAPI)** | Python ecosystem for scrapers/resolvers, async, performance |
| **BullMQ/Redis** | Reliable background jobs (EPG sync, source health checks) |
| **Cloudflare** | DDoS, Turnstile, caching, zstd, global edge |
| **No content hosting** | Legal compliance, matches watched.cx model |

---

## 14. Legal / Compliance Notes

- **Do not host content** — only aggregate metadata and resolve user-configured sources
- **DMCA agent** — designate, publish, respond to takedowns
- **Geo-blocking** — optional, based on source restrictions
- **User responsibility** — ToS: users provide own sources, debrid accounts
- **No piracy facilitation** — no bundled pirate sources, no torrent indexing

---

## 15. Next Steps

1. **Review this spec** — confirm/adjust priorities
2. **Initialize monorepo** — `pnpm create turbo@latest watched-clone`
3. **Sprint 1 kickoff** — foundation + auth + TMDB
4. **Weekly sync** — demo, adjust, plan next sprint

---

**Files from recon** (in `recon-output/`):
- `network.json` — 581 requests (full API surface)
- `console.json` — 158 console entries (errors, React devtools)
- `websockets.json` — 0 (no WS used)
- `graphql-ops.json` — 5 (only analytics)
- `anime-map.json` — 2MB anime→TMDB mapping
- `bundles/` — 5 JS chunks + 3 CSS (minified)
- `watched.har` — Full HAR for Chrome DevTools
- `auth-state.json` — Cookies/localStorage for replay

---

*End of SPEC.md*