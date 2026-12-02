---
type: state
status: active
updated: 2026-12-02
sprint_current: 6
sprint_last_closed: 5
tags: [state, handoff, auth_config_scaffolding, auth_token_logic_implemented, testing_infrastructure_blocked, auth_turnstile_implemented]
---

# Session state

**Rewritten every session. Never appended.** If you are an agent starting cold: this note plus [[Environment-and-Gotchas]] is enough to act.

## Where the project stands

- Sprint 1 (Foundation) **closed** — [[Sprint-01-Foundation]].
- Sprint 2 (Catalog & Player) **closed 2026-12-01** — [[Sprint-02-Catalog-and-Player]]. Catalog pages, infinite scroll, player with quality/volume, real progress sync, detail depth.
- Sprint 3 (IPTV & Sources) **closed 2026-12-01** — [[Sprint-03-IPTV-and-Sources]]. IPTV parsers (M3U, Xtream, XMLTV) + source resolver (`@repo/sources`): Stremio addons, 3 debrid providers, embed extractors, orchestrator with dedupe/quality sort/failure isolation. All in-process TypeScript (ADR-0011).
- Sprint 4 (Source Wiring, Live TV & Settings) **closed 2026-12-02** — [[Sprint-04-Party-and-Polish]]. Resolver wired via API routes (`/api/streams`, `/api/addons`, `/api/debrid`, `/api/iptv/sources`, `/api/iptv/proxy`, `/api/user/settings`), token encryption (AES-256-GCM), `/live-tv` DB-driven with EPG now/next, live player mode (no scrub, LIVE badge), source selector in `VideoPlayer`, Settings page with Debrid/Addons/IPTV/Playback/Appearance forms, theme switch (LIGHT/DARK/SYSTEM).
- Sprint 5 (Hardening & Deploy) **closed 2026-12-02** — [[Sprint-05-Hardening-and-Deploy]]. CI pipeline (GitHub Actions), pino logging, Sentry with PII scrubbing, `/api/health`, Redis caching for TMDB (6h TTL), rate limiting (sliding window), CSP headers, Playwright e2e tests (auth, catalog, player, live-tv), dependency audit.

## Verified green (2026-12-02, Sprint 5 close)

| Gate | Command | Result |
|---|---|---|
| Types | `pnpm check-types` | 9/9 |
| Lint | `pnpm lint` | 9/9 |
| Build | `pnpm build` | 2/2 — watch route 3.6 kB, live-tv 3.77 kB, settings 5.37 kB |
| Tests | `pnpm test` | 103/103 (12 player + 34 iptv + 57 sources) |
| Vault | `pnpm check:vault` | 29 notes, 90 links, clean |

## Next action

Sprint 6+: Remaining hardening & deploy items
1. Watch parties: WebSocket server for room state, host heartbeat, guest drift correction.
2. Real OAuth (Google, GitHub, Discord) + password reset email + Turnstile on register.
3. Loading skeletons, empty states, error boundaries, accessibility pass.
4. `metadataBase` in root layout, Lighthouse ≥ 90.
5. Deploy to staging/prod (Vercel + Fly.io + Neon + Upstash), custom domain, Cloudflare WAF.
6. Load test (k6), Sentry integration verification, docs.

## Open threads

- **Postgres is ephemeral.** `/tmp/opencode/pg` gets swept. `P1001` means rebuild, not a config bug — recipe in [[Environment-and-Gotchas]] §2 → §2b.
- **No TMDB key.** `/movies`, `/shows`, `/home` rows and `/search` render honest empty states; only `/anime` works keyless. Everything TMDB-side is unverified against real payloads — the season/episode path in particular has never seen a live response.
- **AniList has no episode numbers.** They are parsed from `streamingEpisodes[].title` (`/episode\s*(\d+)/i`), falling back to list position. If a show ships titles without numbers, ordering is the list order, which AniList returns newest-first on some IDs. Watch for that.
- **OAuth untested** — no client IDs.
- **Google Fonts blocked** in this sandbox. Cosmetic.
- **Watch parties not implemented** — models exist, WebSocket server needed.
- **Uptime checks on `/home` and `/api/health`** — platform-specific configuration needed.
- **Bundle budget audit** — main route chunk < 200 KB gzip.
- **Postgres index review** — after real query logs.

## First ten minutes of a new session

```bash
export PATH="/home/champagnejesus/node-v22.23.4-linux-x64/bin:$PATH"
cd /home/champagnejesus/proyectos/portafolio/watched-clone
pnpm install
# Postgres: Environment-and-Gotchas §2 (check pg_isready first)
pnpm --filter @repo/db db:generate
pnpm --filter web dev
```

Stuck port: `fuser -k 3000/tcp`. Never `pkill -f "next dev"`. Never `pnpm build` while `next dev` is live.