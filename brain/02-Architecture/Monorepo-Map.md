---
type: architecture
status: active
updated: 2026-12-01
tags: [architecture, monorepo]
---

# Monorepo map

Turborepo + pnpm workspaces. 11 workspace projects. Every package is `main: ./src/index.ts` — source, not build output.

## Apps

| Path | Name | Owns |
|---|---|---|
| `apps/web` | `web` | The product. Next.js 14.2.15, App Router, port 3000 |
| `apps/docs` | `docs` | Turborepo scaffold, kept as a smoke test for the toolchain |

## Packages

| Path | Name | Owns | State |
|---|---|---|---|
| `packages/db` | `@repo/db` | Prisma schema, client singleton, migrations, seed | working |
| `packages/auth` | `@repo/auth` | NextAuth v5 config, `auth()`, `registerUser()` | working |
| `packages/catalog` | `@repo/catalog` | TMDB + AniList clients, Zod schemas, mappers | TMDB working, AniList mapper unused |
| `packages/player` | `@repo/player` | Player types + wrapper | types only |
| `packages/sources` | `@repo/sources` | Source resolution types | types only |
| `packages/iptv` | `@repo/iptv` | M3U / Xtream / EPG parsing | types only |
| `packages/ui` | `@repo/ui` | Button + shadcn primitives, `cn()` | working |
| `packages/eslint-config` | `@repo/eslint-config` | `base`, `next-js`, `react-internal` configs | working |
| `packages/typescript-config` | `@repo/typescript-config` | `base`, `nextjs`, `react-library` tsconfigs | working |

## Dependency direction

```
web  → ui, auth, catalog, db
auth → db
catalog (independent)
player, sources, iptv (independent)
```

Nothing depends on `web`. Domain packages never import app code. That is what makes the planned extraction into separate services possible.

## Workspace wiring

- `pnpm-workspace.yaml` globs `apps/*` and `packages/*`.
- `turbo.json` tasks: `build`, `lint`, `check-types`, `dev`, `db:push`, `db:generate`, `db:migrate`, `db:studio`, `db:seed`.
- Cross-package imports resolve through pnpm symlinks to `src/`, so a type error in `@repo/catalog` surfaces inside `web`'s typecheck, not at runtime.

## Root scripts

```json
{ "build": "turbo run build", "dev": "turbo run dev", "lint": "turbo run lint",
  "format": "prettier --write \"**/*.{ts,tsx,md}\"", "check-types": "turbo run check-types" }
```

Export surfaces: [[Packages]]. Toolchain traps: [[Environment-and-Gotchas]].
