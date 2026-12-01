---
type: decision
adr: 5
status: accepted
date: 2026-11-30
tags: [adr, database]
---

# ADR-0005 — Prisma 5.22 on PostgreSQL

## Context
Relational data with clear ownership (users own history, favorites, sources) and a lot of optional metadata fields. Needs typed access from a monorepo package and a migration story that works in CI.

## Decision
Prisma **5.22** with `prisma-client-js`, PostgreSQL as the provider, schema at `packages/db/prisma/schema.prisma`, client re-exported from `@repo/db`.

## Consequences
- Types flow from schema to app with no codegen ceremony beyond `prisma generate`.
- `migrate deploy` in CI and release steps; `migrate dev` locally. Never `db push` against a real database.
- The baseline migration was generated offline with `migrate diff --from-empty --to-schema-datamodel` because no database existed at authoring time. It was later applied for real and verified — see [[Sprint-01-Foundation]].
- Cost: Prisma's engine adds startup weight; acceptable at this scale.
- `packages/db/.env` must exist for CLI commands — the CLI resolves `.env` relative to the schema, not the repo root. See [[Environment-and-Gotchas]].

## Rejected
- **Drizzle** — lighter and SQL-first, but the schema-as-source-of-truth ergonomics and migration diffing are what this project needs.
- **MongoDB** — the relations here are genuinely relational (`@@unique` composites everywhere).
- **SQLite for dev** — divergent behavior from production Postgres, and the `@db.Text` and enum usage would not match.
