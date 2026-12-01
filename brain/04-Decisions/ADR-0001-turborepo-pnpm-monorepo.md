---
type: decision
adr: 1
status: accepted
date: 2026-11-30
tags: [adr, tooling]
---

# ADR-0001 — Turborepo + pnpm monorepo

## Context
The product has four separable domains (catalog, sources/player, IPTV, auth) that will eventually run as different services. Starting as a single app guarantees a painful extraction later.

## Decision
One repo, pnpm workspaces, Turborepo orchestration. `apps/*` for deployables, `packages/*` for domain libraries. Internal packages named `@repo/*`.

## Consequences
- Shared types are free: a change in `@repo/catalog` typechecks inside `web` immediately.
- Turborepo caching makes the 9-project lint/typecheck pass take seconds on a warm cache.
- The build is a graph, so a broken package blocks the app. That is the point.
- Cost: pnpm's strict node_modules layout surfaces peer-dependency problems early and loudly.

## Rejected
- **Single Next.js app with `src/lib`** — no boundary enforcement, extraction later means a rewrite of import paths and a fight over circular deps.
- **Nx** — more capable, much heavier; the team is one person and Turborepo's model fits the shape.
- **npm/yarn workspaces** — pnpm's symlinked workspace protocol is what makes TS-source packages work cleanly. See [[ADR-0004-packages-as-ts-source]].
