---
type: decision
adr: 6
status: accepted
date: 2026-12-01
tags: [adr, player]
---

# ADR-0006 — Custom player over hls.js + Shaka

## Context
Sources arrive in three protocols: HLS (`.m3u8`, the IPTV standard), DASH (debrid and some embeds), and progressive MP4. Browsers support HLS natively on Safari only; DASH essentially nowhere without a library. Streams frequently require custom `Referer`/`User-Agent`, which a bare `<video>` cannot send.

## Decision
Own the player surface: `hls.js@1.5.14` for HLS, `shaka-player@4.7.0` lazy-loaded for DASH, native `<video>` for progressive. One `StreamSource` contract in `@repo/player`, protocol chosen internally.

## Consequences
- Custom headers are possible because hls.js and Shaka expose request hooks. This is the deciding factor — without it, half the IPTV channels simply do not play.
- Subtitle tracks, quality selection, and error recovery stay in our control.
- Cost: we own the keyboard map, the controls, accessibility, and every browser bug. Roughly a sprint of work to do well.
- Shaka is large; it must be dynamically imported inside the DASH branch or the main bundle pays for a protocol most users never hit.

## Rejected
- **`<video>` alone** — no HLS in Chrome, no DASH, no custom headers.
- **Vidstack / Plyr** — good surfaces, but their HLS/DASH plumbing still bottoms out in hls.js and Shaka, and custom header injection through their abstraction is awkward. The abstraction cost exceeds the saved work.
- **video.js** — heavy, plugin-tree, legacy skinning model; fighting it costs more than writing controls.
- **Server-side transcode to a single protocol** — correct at scale, absurd for one person with no GPU host.
