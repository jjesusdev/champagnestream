---
type: decision
adr: 4
status: accepted
date: 2026-12-01
tags: [adr, tooling, typescript]
---

# ADR-0004 — Packages consumed as TypeScript source

## Context
Internal packages (`@repo/ui`, `@repo/catalog`, `@repo/auth`) are only ever consumed by apps in the same repo. Building them to `dist/` adds a watch step, a stale-artifact class of bugs, and a build ordering dependency.

## Decision
Every internal package points `main`/`types`/`exports` at `./src/index.ts`. No build step for packages. Next.js transpiles them (`transpilePackages` where needed).

## Consequences
- Editing `@repo/ui` hot-reloads `apps/web` with no rebuild.
- Turborepo tasks only build `apps/*` — 2 build tasks, not 11.
- **`declaration` must be off** in every tsconfig that emits or typechecks across these packages, and `declarationMap` with it. With declaration emit on, TS tries to name inferred component return types and fails with `TS2742: The inferred type of 'X' cannot be named without a reference to .pnpm/@types+react@19...`. This bit the whole web app until `declaration: false` was set in `apps/web`, `apps/docs`, and `packages/auth`.
- Subpath exports must be declared explicitly (`"./components/*"`, `"./lib/utils"`). A file path import like `@repo/ui/button` resolves only if the export map allows it — the docs app broke on exactly that.
- Consequence for publishing: nothing here is publishable as-is. That is fine; nothing here is published.

## Rejected
- **tsup / unbuild per package** — a build step and a watch loop to solve a problem the bundler already solves.
- **`paths` aliases in each app tsconfig** — duplicates the dependency graph and drifts from `package.json`.
