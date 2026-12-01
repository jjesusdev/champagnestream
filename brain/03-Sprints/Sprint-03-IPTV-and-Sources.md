---
type: sprint
sprint: 3
status: planned
updated: 2026-12-01
tags: [sprint, iptv, sources, backend]
---

# Sprint 3 — IPTV & Sources

**Goal**: live TV works, and source resolution moves off the browser.

**Done when**: an M3U playlist parses into `IPTVChannel` rows, a channel plays, the EPG strip shows what is on now, and `/live-tv` is driven by the database instead of the hardcoded slots.

## IPTV

- [ ] `packages/iptv`: M3U parser — handle `#EXTM3U`, `#EXTINF` with `tvg-id`, `tvg-name`, `tvg-logo`, `tvg-shift`, `group-title`, then the URL line.
- [ ] Xtream: `player_api.php?username&password&action=get_live_streams` and `get_simple_data_table` for EPG.
- [ ] Normalize both into `IPTVChannel` + `EPGEvent`. Upsert on `[sourceId, externalId]`.
- [ ] `referrer` and `userAgent` from `#EXTVLCOPT:http-referrer` / `http-user-agent` — many streams 403 without them.
- [ ] Sync job: on demand now, scheduled in Sprint 5. Update `IPTVSource.lastSync` and `channelCount`.

## Live TV UI

- [ ] `/live-tv` reads `IPTVSource` → channels grouped by `group`.
- [ ] Channel switcher with search; EPG "now / next" from `EPGEvent` where `startTime <= now < endTime`.
- [ ] Player in live mode: no scrub bar, no duration, live-edge indicator.
- [ ] Channel logos via `next/image`, allowlist the common hosts or use `unoptimized` for arbitrary domains.

## Backend extraction

The browser cannot call debrid or embed providers — CORS, and secrets must not ship.

- [ ] FastAPI service (`services/resolver`): `/streams/{type}/{id}` → `StreamSource[]`.
  - Stremio addon calls, ordered by `StremioAddon.priority`
  - Real-Debrid `/unrestrict/link`, AllDebrid, Premiumize
  - Embed scraping with a headless fetch, timeout 8 s per provider
- [ ] Redis + BullMQ worker for IPTV sync and metadata warm-up.
- [ ] `NEXT_PUBLIC_RESOLVER_URL` in the web app; keep the Next API route as a thin proxy so the client contract does not change.

## Debrid

- [ ] OAuth/token flow per provider, stored in `DebridAccount` (token already `@db.Text`, `expiresAt` present).
- [ ] Token refresh on 401, single retry.
- [ ] Never log a token; redact in error paths.

## Acceptance

- Paste an M3U URL → channels appear, one plays.
- Xtream credentials → same result.
- Killing the resolver returns a clean `503`, not a stack trace.

Prev: [[Sprint-02-Catalog-and-Player]] · Next: [[Sprint-04-Party-and-Polish]]
