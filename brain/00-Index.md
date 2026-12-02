---
type: index
status: active
updated: 2026-12-01
tags: [index, moc]
---

# watched-clone — brain

Everything an agent or a human needs to resume this project cold. Read top to bottom the first time; after that this note is your table of contents.

## Read order in a fresh session

1. [[01-Session-State]] — what is true *right now*. Volatile. Read first, always.
2. [[Architecture-Overview]] — the shape of the system in one screen.
3. The sprint you are working: [[Sprint-02-Catalog-and-Player]] is closed; [[Sprint-03-IPTV-and-Sources]] is next.
4. [[Environment-and-Gotchas]] — the traps that cost hours. Non-negotiable.
5. [[Commands]] — copy-paste commands, already correct for this machine.

## Map of content

### Architecture
- [[Architecture-Overview]] — layers, data flow, boundaries
- [[Monorepo-Map]] — every workspace project and what it owns
- [[Data-Model]] — 15 Prisma models, 7 enums
- [[Auth-Flow]] — NextAuth v5, JWT, credentials + OAuth
- [[Player-and-Sources]] — player contract and source resolution strategy

### Sprints
- [[Sprint-01-Foundation]] — complete, with evidence
- [[Sprint-02-Catalog-and-Player]] — closed
- [[Sprint-03-IPTV-and-Sources]] — closed
- [[Sprint-04-Party-and-Polish]] — closed
- [[Sprint-05-Hardening-and-Deploy]] — closed
- [[Sprint-06-Watch-Party-Auth-Deploy]]

### Decisions
- [[ADR-0001-turborepo-pnpm-monorepo]]
- [[ADR-0002-nextjs14-app-router]]
- [[ADR-0003-nextauth-v5-jwt]]
- [[ADR-0004-packages-as-ts-source]]
- [[ADR-0005-prisma-postgres]]
- [[ADR-0006-custom-player-hls-shaka]]
- [[ADR-0007-eslint10-and-toolchain-pins]]
- [[ADR-0008-native-obsidian-vault]]
- [[ADR-0009-anilist-first-class-source]]
- [[ADR-0010-no-grid-virtualization]]
- [[ADR-0011-resolver-in-process]]

### Operations
- [[Environment-and-Gotchas]] — PATH, Postgres, port kills, env duplication
- [[Commands]] — dev, db, checks, seed, CI equivalents
- [[Env-Vars]] — every variable, who reads it, what breaks without it

### Reference
- [[API-Routes]] — every route that exists today
- [[Packages]] — dependency graph and export surfaces
- [[Upstream-watched-cx]] — recon notes on the reference product

## The three rules that keep the vault honest

1. **One fact, one home.** If it lives in code, link to it — do not paste it. Duplicated truth rots.
2. **[[01-Session-State]] is rewritten, never appended.** Appending turns it into a diary and a diary is useless as a handoff.
3. **A decision gets an ADR the day it is made**, not after you forget why.

## Live dashboards

- `Bases/Sprints.base` — every sprint with status, filtered and sorted
- `Bases/Decisions.base` — every ADR by date
- `Canvas/Project-Map.canvas` — the project as a picture

## Where the code is

`/home/champagnejesus/proyectos/portafolio/watched-clone` — git root is the parent `portafolio/`. Spec: `portafolio/SPEC.md`, plan: `portafolio/PLAN.md`.
