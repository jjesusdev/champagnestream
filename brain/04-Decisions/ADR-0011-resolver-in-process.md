---
type: decision
adr: 0011
status: accepted
date: 2026-12-01
tags: [adr, architecture, resolver]
---

# ADR-0011 — Source resolver lives in-process (TypeScript), not a separate FastAPI service

## Context

Sprint 3 PLAN.md specified a FastAPI microservice (`services/resolver`) for source resolution (Stremio addons, debrid, embeds). During implementation, the resolver was written in TypeScript inside the monorepo (`@repo/sources`) because:

1. **Single runtime, single deploy**: The Next.js web app already runs on Node.js; adding a Python service would require a second runtime, second deploy target, second health check, and inter-service auth.
2. **Type sharing**: `StreamSource` is defined in `@repo/sources` and consumed by `@repo/player` and `apps/web`. Keeping resolution in TypeScript means the output type is the same as the consumer type — no drift, no duplication.
3. **Test velocity**: Vitest runs in the same process as the code. A FastAPI service would need a separate test stack (pytest + testcontainers or mock server), slowing the feedback loop.
4. **No CORS/secrets issue**: The resolver runs on the server (Next.js API routes call it directly). The browser never calls debrid or embed endpoints — the API routes do. This was the original reason for a separate service, but a server-only module in the same process achieves the same isolation.

## Decision

The source resolver is implemented as `@repo/sources` (TypeScript, consumed as source via `main: ./src/index.ts`). Next.js API routes in `apps/web` call `resolveSources()` directly. No separate HTTP service exists.

## Consequences

- **Easier**: One language, one test runner, one deploy, shared types, zero network hop for resolution.
- **Harder**: Long-running debrid polls (up to 20 s) block a Node.js event loop thread. Mitigation: the poll loop uses `setTimeout` yielding to the event loop; in practice this is fine for the expected concurrency. If it becomes a bottleneck, move only the poll loop to a worker thread or BullMQ job.
- **Never reintroduce**: A separate FastAPI resolver service. The architectural cost (deploy, auth, type sync, test infra) outweighs the theoretical benefit of language isolation.

## Rejected

- **FastAPI microservice** — adds operational complexity, type drift risk, and deploy surface area for no runtime isolation benefit (the Node.js process already isolates secrets from the browser).
- **Node.js worker thread for polling** — premature optimization; current `setTimeout`-based polling yields adequately.

Related: [[00-Index]], [[Sprint-03-IPTV-and-Sources]]