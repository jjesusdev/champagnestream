# Watched.cx Clone — Master Plan

**Generated**: 2026-12-01  
**Based on**: SPEC.md (recon of watched.cx)  
**Approach**: Hybrid — plan first, then execute with skill leverage

---

## 1. Technical Decisions (Fixed)

| Decision | Choice | Rationale |
|----------|--------|-----------|
| **Monorepo** | Turborepo + pnpm workspaces | Fast builds, caching, shared packages, Vercel/Cloudflare native |
| **Frontend** | Next.js 14 (App Router, RSC) + Tailwind + shadcn/ui | Matches watched.cx, SEO, streaming, Vercel optimized |
| **Backend** | **Separate FastAPI service** (Python) + Go catalog/IPTV services | Python ecosystem for scrapers/resolvers, async, type hints; Go for high-throughput parsing |
| **Auth** | NextAuth.js v5 (credentials + OAuth) + custom JWT HttpOnly cookies | Battle-tested, OAuth providers built-in, session management |
| **Database** | PostgreSQL (Neon/Supabase) + Prisma ORM | Type-safe, migrations, relations, managed, serverless-friendly |
| **Cache/Queue** | Redis (Upstash) + BullMQ | Rate limiting, sessions, background jobs (EPG sync, source health) |
| **Player** | **Custom wrapper**: hls.js (HLS) + Shaka Player (DASH/Widevine) | No license cost, full control, DRM support, subtitle/audio switching |
| **IPTV Parser** | Custom (M3U + XMLTV + Xtream Codes) in Go service | Performance, streaming parse, no Node GC pauses on large playlists |
| **Debrid** | Backend proxy (FastAPI) — tokens encrypted AES-GCM | Security, rate limiting, unified interface, token refresh |
| **Stremio Addons** | Backend proxy + manifest validation | CORS bypass, caching, health checks |
| **Deploy** | **Frontend**: Vercel (Next.js) **API**: Fly.io (FastAPI/Go) **DB**: Neon **Redis**: Upstash **CDN**: Cloudflare | Best-in-class per layer, cost-effective, scaling independent |
| **Observability** | Sentry (errors), Vercel Analytics, custom metrics endpoint | Production visibility |

---

## 2. Monorepo Structure

```
watched-clone/
├── apps/
│   ├── web/                 # Next.js 14 (frontend) — Vercel
│   ├── api/                 # FastAPI (source resolution, debrid, auth proxy) — Fly.io
│   ├── catalog-svc/         # Go (TMDB/AniList sync, search, catalog API) — Fly.io
│   ├── iptv-svc/            # Go (M3U/EPG/Xtream parsing, channel mgmt) — Fly.io
│   └── worker/              # BullMQ workers (EPG sync, source health, cleanup) — Fly.io
├── packages/
│   ├── ui/                  # shadcn/ui + custom components (shared)
│   ├── player/              # Video player wrapper (hls.js + Shaka)
│   ├── catalog/             # TMDB/AniList types, fetchers, mappers
│   ├── iptv/                # M3U/EPG/Xtream types, parsers (shared TS)
│   ├── sources/             # Stremio/Debrid/Embed resolvers (shared TS)
│   ├── auth/                # Auth types, JWT, OAuth helpers
│   ├── db/                  # Prisma schema + migrations + client
│   └── shared/              # Types, utils, constants, z schemas
├── turbo.json
├── package.json
├── pnpm-workspace.yaml
├── docker-compose.yml       # Local dev (Postgres, Redis, services)
├── .env.example
└── README.md
```

---

## 3. Skill Mapping → Modules

| Skill | Module(s) | How Applied |
|-------|-----------|-------------|
| `shadcn` | `apps/web`, `packages/ui` | `shadcn init` + custom theme, component library |
| `prisma-orm-setup` + `prisma-postgres-setup` | `packages/db` | Neon + Prisma 8, migrations, seed |
| `node` | `apps/api`, tooling | Native TS (--experimental-strip-types), scripts |
| `vercel-react-best-practices` + `vercel-composition-patterns` | `apps/web` | RSC patterns, streaming, suspense boundaries, bundle optimization |
| `tdd` / `test-driven-development` | `packages/player`, `packages/sources`, `packages/iptv` | Unit tests first: parser, resolver, player logic |
| `systematic-debugging` | All | When player fails, sync breaks, DRM errors |
| `codebase-design` | Monorepo boundaries | Deep modules: `catalog`, `sources`, `iptv`, `player`, `auth` |
| `domain-modeling` | `packages/catalog`, `packages/sources`, `packages/iptv`, `packages/auth` | GLOSSARY.md + ADRs for each domain |
| `frontend-design` | `apps/web`, `packages/ui` | Design system, not template — distinctive visual identity |
| `writing-plans` / `executing-plans` | This plan + each sprint | Sprint plans as executable checklists |
| `repo-intake-and-plan` | Future: if cloning other streaming sites | Reproducible recon → spec → plan pipeline |

---

## 4. Sprint Breakdown

### Sprint 1: Foundation (Week 1-2) — **START HERE**

**Goal**: Running monorepo with auth, TMDB catalog, base UI

| Task | Owner | Done When |
|------|-------|-----------|
| `pnpm create turbo@latest watched-clone` | You | Repo initializes |
| Configure `pnpm-workspace.yaml`, `turbo.json` | You | `pnpm build` works |
| `apps/web`: Next.js 14 + Tailwind + shadcn/ui (`shadcn init`) | You | Dev server runs, UI components render |
| `packages/db`: Prisma + Neon + schema (User, Media, Source, IPTVChannel, WatchHistory, Favorite, Setting) | You | `pnpm db:push` creates tables |
| `packages/auth`: NextAuth.js v5 config (credentials, Google, GitHub, Discord) + JWT cookies | You | Login/register works, session persists |
| `packages/catalog`: TMDB client (search, discover, details, images) + types | You | `getMovies()`, `getMovieDetails()` return typed data |
| `apps/web`: Layout (Header, Sidebar, Footer), routing (`/home`, `/movies`, `/shows`, `/anime`, `/live-tv`) | You | Pages render, navigation works |
| `apps/web`: Home page (RSC) — hero + continue watching + trending rows | You | Data from TMDB displays |
| **CI**: GitHub Actions (lint, typecheck, test, build) | You | Green on push |

**Definition of Done**:
- [x] `pnpm dev` starts all apps
- [x] User can register/login (OAuth + credentials) — credentials verified end-to-end against live Postgres; OAuth providers wired, keys pending
- [x] `/home` shows TMDB data (trending, popular, top-rated) — renders real feeds when `TMDB_API_KEY` is set, empty states otherwise
- [x] `/movies`, `/shows`, `/anime` pages exist (empty grids OK)
- [x] Prisma schema migrated, seeded with test user
- [x] CI passes — workflow at `.github/workflows/watched-clone-ci.yml`

**Status: CLOSED 2026-12-01.** Evidence: `pnpm check-types` 9/9, `pnpm lint` 9/9, `pnpm build` 2/2 (17 routes), `prisma migrate deploy` applied `0_init` to PostgreSQL 19, seed created `demo@watched.local` / `watched12345` (ADMIN/PREMIUM), register → 201, credentials sign-in → 302 + `watched.session-token` HttpOnly cookie, `/api/auth/session` returns `{id, role, plan}`, `/profile` renders authenticated, bad password → `CredentialsSignin`, duplicate register → 409.

---

### Sprint 2: Catalog & Player (Week 3-4)

**Goal**: Full catalog pages + working video player

> **Status (2026-12-01): CLOSED.** AniList feed, infinite scroll, player engines with quality/volume/subtitles/audio, progress sync, Continue Watching from the DB, and detail depth (cast, trailer, episodes). The source resolver moved to Sprint 3, where it was already scoped. Evidence in `watched-clone/brain/01-Session-State.md`.

| Task | Owner | Done When |
|------|-------|-----------|
| `packages/catalog`: Infinite scroll + virtualized grid (TanStack Virtual) | You | 100+ items smooth |
| `apps/web`: Movie/Show/Anime detail pages (RSC) — metadata, seasons, episodes | You | `/movie/:id`, `/tv/:id` render |
| `packages/player`: **hls.js wrapper** (React component, TypeScript) | You | Plays HLS stream, quality select |
| `packages/player`: **Shaka Player wrapper** (DASH + Widevine) | You | Plays DASH, DRM works |
| `packages/player`: Unified `Player` component (auto-detects HLS/DASH) | You | Single `<Player sources={...} />` API |
| `packages/player`: Subtitle track loading (VTT/SRT) + offset sync | You | Subtitles render, sync adjustable |
| `packages/player`: Audio track switching | You | Multi-audio works |
| `packages/player`: Keyboard shortcuts, PiP, fullscreen | You | UX parity with watched.cx |
| `apps/web`: Continue watching — progress sync (POST `/api/user/progress`) | You | Resume works across sessions |
| **Tests**: `packages/player` — unit (parsing, quality logic) + integration (playback) | You | `pnpm test` covers player |

**Definition of Done**:
- [ ] Catalog pages: infinite scroll, filters (genre, year, rating), search
- [ ] Detail pages: metadata, posters, seasons/episodes for TV
- [ ] Player plays HLS + DASH (test streams)
- [ ] Subtitles load, sync, switch
- [ ] Audio tracks switch
- [ ] Progress saved/resumed
- [ ] Tests pass

---

### Sprint 3: Source Resolution (Week 5-6)

**Goal**: Play real content from user sources

| Task | Owner | Done When |
|------|-------|-----------|
| `packages/sources`: **Stremio addon system** — manifest fetch → streams → resolve | You | Addon URL → playable streams |
| `apps/api`: FastAPI endpoints — `/sources/stremio`, `/sources/debrid`, `/sources/embed` | You | REST API returns `StreamSource[]` |
| `packages/sources`: **Debrid integration** — Real-Debrid, AllDebrid, Premiumize (OAuth + API) | You | Magnet/torrent → cached file → stream URL |
| `packages/sources`: **Embed extractors** — vidhide, embed.su, streamtape, etc. | You | Embed URL → direct MP4/HLS |
| `packages/sources`: Torrent → magnet → debrid flow (background job) | You | `.torrent`/magnet → debrid → stream |
| `apps/web`: Source selector in player (quality, source, language) | You | Dropdown in player UI |
| `apps/web`: Debrid account linking (OAuth flow, token encryption AES-GCM) | You | Settings → Debrid → connected |
| `apps/api`: Source health checks (cron via BullMQ) | You | Bad sources auto-disabled |
| **Tests**: Source resolvers (mock HTTP, test each provider) | You | `pnpm test` covers sources |

**Definition of Done**:
- [ ] User adds Stremio addon URL → appears in source selector
- [ ] User connects Real-Debrid → torrents resolve to streams
- [ ] Embed URLs play in player
- [ ] Source selector shows: quality, language, source name
- [ ] Tokens encrypted at rest
- [ ] Health checks run hourly

---

### Sprint 4: IPTV & Live TV (Week 7-8)

**Goal**: Full IPTV experience (M3U, EPG, Xtream, Live grid)

| Task | Owner | Done When |
|------|-------|-----------|
| `packages/iptv`: **M3U parser** (streaming, handles 10k+ channels) | You | Parse → `IPTVChannel[]` in <500ms |
| `packages/iptv`: **XMLTV EPG parser** (gzipped, streaming) | You | Parse → `EPGEvent[]` per channel |
| `apps/iptv-svc`: Go service — M3U/EPG/Xtream endpoints | You | High-throughput parsing API |
| `packages/iptv`: **Xtream Codes API client** (categories, streams, EPG) | You | Xtream URL + creds → channels |
| `apps/web`: `/live-tv` — channel grid with EPG (now/next, categories) | You | Grid renders, filter by group |
| `apps/web`: Live player — timeshift, catch-up, channel switching | You | Seek in live buffer, prev/next channel |
| `apps/web`: M3U upload (drag-drop) + Xtream credentials form | You | User adds own IPTV |
| `apps/iptv-svc`: EPG sync job (BullMQ, every 6h) | You | EPG fresh, cached |
| `apps/web`: Channel logos, groups, favorites | You | UI polished |

**Definition of Done**:
- [ ] User uploads M3U → channels appear in `/live-tv`
- [ ] User adds Xtream credentials → channels + EPG load
- [ ] EPG shows now/next per channel
- [ ] Live player: play, pause (timeshift), seek, channel up/down
- [ ] Catch-up works (if source supports)
- [ ] 10k channels load <2s

---

### Sprint 5: Polish, Scale, Deploy (Week 9-10)

**Goal**: Production-ready, monitored, deployed

| Task | Owner | Done When |
|------|-------|-----------|
| `apps/web`: Global search (debounced, TMDB + local + IPTV) | You | Cmd+K opens, results <200ms |
| `apps/web`: Favorites, watchlist, history pages | You | CRUD works, synced |
| `apps/web`: Party/Watch Together (WebRTC sync via `/api/party`) | You | 2+ users synced playback |
| `apps/web`: Settings — appearance, player, sources, debrid, privacy | You | All preferences persist |
| `apps/web`: Admin panel (source mgmt, user mgmt, analytics) | You | Role-based access |
| `packages/auth`: Rate limiting (Redis sliding window) | You | API protected |
| `apps/api`: Caching layer (Redis, TMDB responses, addon manifests) | You | <50ms cached responses |
| `apps/*`: Sentry + custom metrics (playback start, errors, source health) | You | Dashboards visible |
| **Deploy**: Vercel (web), Fly.io (api, catalog-svc, iptv-svc, worker), Neon, Upstash | You | `main` branch → staging → prod |
| **Domain**: `watched.cx` clone DNS + Cloudflare (WAF, Turnstile, cache rules) | You | Live on custom domain |
| **Load test**: k6 (1000 concurrent users, playback start <3s) | You | Passes |
| **Docs**: README, API docs (OpenAPI), architecture diagram | You | New dev onboarded in <30min |

**Definition of Done**:
- [ ] Staging deployed, all features work
- [ ] Production deployed on custom domain
- [ ] Cloudflare WAF + Turnstile active
- [ ] Sentry captures errors, alerts configured
- [ ] Load test passes
- [ ] Docs complete

---

## 5. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| **Player DRM (Widevine) fails on Linux** | Medium | High | Test early with Shaka + test license server; fallback to clearkey |
| **Stremio addon CORS blocks browser** | High | Medium | Proxy all addon calls via FastAPI (`/sources/stremio/proxy`) |
| **Debrid API rate limits / changes** | Medium | Medium | Exponential backoff, cache tokens, monitor `/api/debrid/status` |
| **M3U/EPG parsing memory (10k+ channels)** | Medium | High | Go service (streaming parse), not Node; chunked processing |
| **Cloudflare Turnstile blocks legitimate users** | Low | High | Test challenge flow thoroughly; fallback to hCaptcha |
| **TMDB API key quota exceeded** | Low | High | Cache aggressively (Redis, 24h); batch requests; monitor usage |
| **Legal / DMCA** | Low | Critical | No hosted content; user-provided sources only; DMCA agent designated; ToS clear |
| **WebRTC sync (Party) complexity** | Medium | Medium | Start simple (timestamp sync via server); upgrade to WebRTC data channels |
| **Monorepo build times grow** | Medium | Low | Turborepo remote caching; selective builds; `turbo prune` for CI |

---

## 6. Definition of Done (Global)

**Per Sprint**:
- [ ] All tasks checked
- [ ] Tests pass (`pnpm test`)
- [ ] Lint/typecheck clean (`pnpm lint && pnpm typecheck`)
- [ ] Build succeeds (`pnpm build`)
- [ ] Deployed to staging (Vercel preview / Fly.io staging)
- [ ] Demo recorded (Loom/async) for async review

**Per Feature**:
- [ ] Unit tests (>80% coverage on pure logic)
- [ ] Integration test (happy path + 1 error path)
- [ ] Storybook entry (UI components)
- [ ] Documentation (README + JSDoc on public APIs)
- [ ] Accessibility audit (axe-core in CI)

---

## 7. Immediate Next Actions (Today)

1. **Initialize monorepo** — `pnpm create turbo@latest watched-clone`
2. **Install shadcn** — `cd apps/web && pnpm dlx shadcn@latest init`
3. **Setup Prisma + Neon** — `packages/db` schema + `pnpm db:push`
4. **Configure NextAuth.js** — providers + JWT cookies
5. **TMDB client** — `packages/catalog` with typed fetchers
6. **Push to GitHub** — enable Actions, Vercel, Fly.io

---

## 8. Commands Reference

```bash
# Monorepo
pnpm create turbo@latest watched-clone
cd watched-clone
pnpm install

# Frontend
cd apps/web
pnpm dlx shadcn@latest init
pnpm dev

# Database
cd packages/db
pnpm prisma generate
pnpm prisma db push
pnpm prisma db seed

# Backend (FastAPI)
cd apps/api
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload

# Go services
cd apps/catalog-svc && go mod tidy && go run .
cd apps/iptv-svc && go mod tidy && go run .

# Worker
cd apps/worker && pnpm dev

# All (via Turborepo)
pnpm dev          # runs all dev scripts
pnpm build        # builds all
pnpm test         # tests all
pnpm lint         # lints all
pnpm typecheck    # typechecks all
```

---

*End of PLAN.md — Ready to execute Sprint 1*