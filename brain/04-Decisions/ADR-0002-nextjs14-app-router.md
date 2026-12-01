---
type: decision
adr: 2
status: accepted
date: 2026-11-30
tags: [adr, frontend]
---

# ADR-0002 — Next.js 14 App Router

## Context
The reference product (watched.cx) runs Next.js 14 with React Server Components behind a proxy — recon confirmed `x-opennext` headers and RSC payloads. Catalog pages are read-heavy and cacheable; the watch page is interactive.

## Decision
Next.js **14.2.15**, App Router, React 18.3.1, TypeScript. Server Components for all catalog routes with `revalidate`; client components only where interaction exists (player, forms, scroll).

## Consequences
- Catalog pages ship almost no JS and get ISR caching from the framework.
- The TMDB client can live server-side only, keeping the API key out of the browser bundle.
- Pinning 14 rather than 15 is deliberate: NextAuth v5 beta and several React 18 typing assumptions in the UI package were validated against 14. Upgrading mid-sprint buys nothing.
- Cost: `params`/`searchParams` are sync objects in 14 — they become Promises in 15, so every page will need a small edit at upgrade time. That edit is known and cheap.

## Rejected
- **Pages Router** — no RSC, no streaming, no per-route caching model.
- **Remix / TanStack Start** — fine frameworks, but zero of the reference product's structure transfers and the team's velocity is in Next.
- **Next 15 at project start** — breaks the pinned beta auth typing for no delivered feature.
