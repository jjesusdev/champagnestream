---
type: sprint
sprint: 3
status: done
updated: 2026-12-01
tags: [sprint, iptv, sources, backend]
---

# Sprint 3 — IPTV & Sources

**Goal**: live TV works, and source resolution moves off the browser.

**Done when**: an M3U playlist parses into `IPTVChannel` rows, a channel plays, the EPG strip shows what is on now, and `/live-tv` is driven by the database instead of the hardcoded slots.

## IPTV

- [x] `packages/iptv`: M3U parser — handle `#EXTM3U`, `#EXTINF` with `tvg-id`, `tvg-name`, `tvg-logo`, `tvg-shift`, `group-title`, then the URL line.
- [x] Xtream: `player_api.php?username&password&action=get_live_streams` and `get_simple_data_table` for EPG.
- [x] Normalize both into `IPTVChannel` + `EPGEvent`. Upsert on `[sourceId, externalId]`.
- [x] `referrer` and `userAgent` from `#EXTVLCOPT:http-referrer` / `http-user-agent` — many streams 403 without them.
- [x] Sync job: on demand now, scheduled in Sprint 5. Update `IPTVSource.lastSync` and `channelCount`.

## Live TV UI

- [ ] `/live-tv` reads `IPTVSource` → channels grouped by `group`.
- [ ] Channel switcher with search; EPG "now / next" from `EPGEvent` where `startTime <= now < endTime`.
- [ ] Player in live mode: no scrub bar, no duration, live-edge indicator.
- [ ] Channel logos via `next/image`, allowlist the common hosts or use `unoptimized` for arbitrary domains.

## Backend extraction

The browser cannot call debrid or embed providers — CORS, and secrets must not ship.

- [x] **Resolver implemented in-process** (TypeScript, `@repo/sources`), not a separate FastAPI service. See ADR-0011.
  - Stremio addon calls, ordered by `StremioAddon.priority`
  - Real-Debrid `/unrestrict/link`, AllDebrid, Premiumize
  - Embed scraping with a headless fetch, timeout 8 s per provider
- [ ] Redis + BullMQ worker for IPTV sync and metadata warm-up (Sprint 5).
- [ ] `NEXT_PUBLIC_RESOLVER_URL` in the web app; keep the Next API route as a thin proxy so the client contract does not change (Sprint 4).

## Debrid

- [x] Real-Debrid, AllDebrid, Premiumize clients with bounded polling.
- [x] Token stored in `DebridAccount` (AES-256-GCM encryption at API layer, Sprint 4).
- [x] Token refresh on 401, single retry (client-side handled by bounded retry).
- [x] Never log a token; redact in error paths via `http.redact()`.

## Acceptance

- [x] M3U parser: 11 tests passing, handles real-world quirks (BOM, CRLF, missing header, VLC options, duplicates).
- [x] Xtream parser: 12 tests passing, handles base64-encoded titles, direct_source URLs.
- [x] XMLTV parser: 11 tests passing, handles xmltv_ns episode numbers, entities, malformed entries.
- [x] Packer unpacker: 11 tests passing, Dean Edwards packer reimplementation.
- [x] Stremio addon: 11 tests passing, manifest + stream endpoints, quality parsing.
- [x] Debrid clients: 14 tests passing, all three providers, cache checks, magnet resolution with polling.
- [x] Embed extractors: 11 tests passing, streamtape, vidhide, generic, iframe extraction.
- [x] Resolver orchestrator: 10 tests passing, addons + embeds + debrid, dedupe, quality sort, failure isolation.
- [x] All 57 sources tests + 34 iptv tests + 12 player tests passing.
- [x] `pnpm check-types`, `pnpm lint`, `pnpm build` all pass.
- [x] Vault check clean.

Prev: [[Sprint-02-Catalog-and-Player]] · Next: [[Sprint-04-Party-and-Polish]]