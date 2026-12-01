---
type: sprint
sprint: 4
status: planned
updated: 2026-12-01
tags: [sprint, party, auth, ui]
---

# Sprint 4 — Party, Auth & Polish

**Goal**: watch parties work, OAuth is real, and the surface stops looking unfinished.

## Watch party

Models `Party` and `PartyParticipant` already exist — no migration needed except `endedAt` if cleanup demands it.

- [ ] WebSocket server (or Socket.IO) for room state; fall back to polling every 2 s if the socket fails.
- [ ] `Party.currentTime` + `isPlaying` as the single source of truth; host broadcasts a heartbeat every 2 s, guests correct when drift > 1.5 s.
- [ ] Join by code, optional `password`, `maxUsers` cap enforced server-side.
- [ ] `PartyParticipant.isSynced` false when a guest drifts or pauses locally; show a "resync" button.
- [ ] Public party listing (`isPublic`).
- **Accept**: two browsers, pause on host → guest pauses within 2 s; a late joiner lands at the right timestamp.

## Auth

- [ ] Wire real OAuth apps: Google, GitHub, Discord. Test the "existing email + OAuth" path — it must link, not duplicate.
- [ ] Password reset: `VerificationToken` + email. Needs an SMTP provider or a local mail catcher for dev.
- [ ] Middleware for `/profile`, `/settings`, `/browse/*/watch` — keep the per-page `auth()` guard as the real check.
- [ ] Rate-limit `POST /api/auth/register` (5/min/IP) and credentials attempts (10/min/IP).
- [ ] Turnstile on register — the reference product uses it, it kills scripted signups.

## Settings

- [ ] Persist every `UserSettings` field through a real form (subtitle styling, quality cap, autoplay, data saver).
- [ ] Theme: `LIGHT`/`DARK`/`SYSTEM` actually applied — today the app is dark-only.
- [ ] Delete account (cascades already configured with `onDelete: Cascade`).

## Surface

- [ ] `metadataBase` in the root layout metadata — the build warns about it on every page.
- [ ] Loading skeletons matching card dimensions; no layout shift.
- [ ] Empty states with a reason and an action, not just a grey box.
- [ ] Error boundaries per route segment.
- [ ] Accessibility pass: focus rings, `aria-label` on icon buttons, real `<button>` elements, skip link.
- [ ] Lighthouse ≥ 90 on `/home` and `/movies` (mobile).

Prev: [[Sprint-03-IPTV-and-Sources]] · Next: [[Sprint-05-Hardening-and-Deploy]]
