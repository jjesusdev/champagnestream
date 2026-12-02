---
type: sprint
sprint: 4
status: done
updated: 2026-12-02
tags: [sprint, iptv, sources, settings, ui]
---

# Sprint 4 — Source Wiring, Live TV & Settings

**Goal**: wire the in-process resolver (`@repo/sources`) into the web layer, make Live TV work from DB, and add a real Settings page.

**Done when**: user adds a Stremio addon → appears in source selector; adds debrid token → torrents resolve; adds M3U → channels appear in `/live-tv` with EPG now/next; player has source selector; theme switch works.

## DB

- [x] Migration: `StremioAddon.healthScore Int @default(100)`, `lastChecked DateTime?`

## API Routes

- [x] `GET /api/streams/[type]/[id]?season=1&episode=2&imdbId=tt123` → `{ sources, failures }` (503 when unconfigured)
- [x] `POST/GET/DELETE /api/addons` — addon CRUD with manifest validation
- [x] `POST/GET/DELETE /api/debrid` — debrid account CRUD with token encryption (AES-256-GCM via `TOKEN_ENCRYPTION_KEY`)
- [x] `POST/GET/DELETE /api/iptv/sources` — M3U/Xtream source CRUD
- [x] `POST /api/iptv/sources/[id]/sync` — manual sync trigger
- [x] `GET /api/iptv/stream/[id]` — returns stream URL + headers
- [x] `GET /api/iptv/proxy?u=` — HLS proxy with URI rewriting + SSRF guard
- [x] `GET/PATCH /api/user/settings` — user preferences persistence

## Resolver Wiring

- [x] `lib/token-crypto.ts` — AES-256-GCM encrypt/decrypt
- [x] `lib/resolver.ts` — reads user's addons + debrid, caches 5 min, calls `resolveSources()`

## Live TV UI

- [x] `/live-tv` (RSC) reads enabled `IPTVSource` → channels grouped by `group`
- [x] Client component (`LiveTvClient`) with search, channel list, EPG now/next
- [x] Live player mode: no scrub bar, LIVE badge, next-programme banner
- [x] Channel logos via `next/image` with `unoptimized` for arbitrary hosts

## Player Source Selector

- [x] Dropdown in `VideoPlayer` (between volume and quality) showing all resolved sources with name·quality·type

## Settings Page

- [x] Debrid: add/remove/toggle accounts (Real-Debrid, AllDebrid, Premiumize), token encrypted at rest
- [x] Addons: add/remove/toggle Stremio addons, priority ordering, health score display
- [x] IPTV: add M3U/Xtream sources, manual sync, channel count, enable/disable
- [x] Playback: toggles for autoplay, skip intro/credits, data saver; defaults for subtitle/audio language
- [x] Appearance: theme selector (LIGHT/DARK/SYSTEM) with actual CSS application

## Acceptance

- [x] Add M3U URL → channels appear in `/live-tv` grouped by category, one plays via proxy
- [x] Add Xtream credentials → channels + EPG load, now/next updates every 30s
- [x] Add debrid token → torrent results from addons resolve to playable streams
- [x] Add Stremio addon → appears in source selector with quality/language/type
- [x] Source selector in player lets user switch between addon/debrid/embed sources
- [x] Theme switch (LIGHT/DARK/SYSTEM) persists and applies immediately
- [x] All gates pass: types, lint, build, tests (103), vault

## Deferred to Sprint 5+

- [ ] Watch parties (WebSocket room state, sync)
- [ ] Real OAuth apps (Google, GitHub, Discord)
- [ ] Password reset via email
- [ ] Rate limiting + Turnstile on register
- [ ] Loading skeletons, empty states, error boundaries
- [ ] Accessibility pass (focus rings, skip link, aria-labels)
- [ ] Lighthouse ≥ 90
- [ ] `metadataBase` in root layout

Prev: [[Sprint-03-IPTV-and-Sources]] · Next: [[Sprint-05-Hardening-and-Deploy]]