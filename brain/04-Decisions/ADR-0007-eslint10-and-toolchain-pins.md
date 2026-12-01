---
type: decision
adr: 7
status: accepted
date: 2026-12-01
tags: [adr, tooling, eslint]
---

# ADR-0007 — ESLint 10 pinned everywhere, and the rest of the toolchain

## Context
`@repo/eslint-config` ships a flat config that uses `no-unassigned-vars` and the ESLint 10 core rule set. Packages that resolved ESLint 9.20 failed at config load:

```
TypeError: Key "rules": Key "no-unassigned-vars": Could not find "no-unassigned-vars" in plugin "@".
```

That is not a lint error — it is the config parser dying before linting starts.

## Decision
Pin **ESLint 10.9.1** in every workspace package (apps and packages alike), matching `@repo/eslint-config`. Also pinned: Node **22.23.4**, pnpm **11.25.0**, TypeScript **5.7.3**, Prettier via `eslint-config-prettier`.

## Consequences
- Uniform versions mean one flat config serves every package; no per-package overrides for rule availability.
- Package-level ESLint configs must exist for packages that were missing them (`db`, `catalog`, `sources`, `iptv`, `auth` → `base`; `player`, `ui` → `react-internal`). Without a config file, ESLint 10 refuses to run.
- After changing pins, `pnpm install` must be re-run before evaluation or the old binary is still linked.
- `pnpm approve-builds --all` is required for Prisma and esbuild post-install scripts under pnpm 11.

## Rejected
- **Downgrade the shared config to ESLint 9** — trades a working rule set for compatibility with nothing in particular.
- **Per-package mixed versions** — that is the failure state this ADR exists to prevent.

Related trap: [[Environment-and-Gotchas]].
