# champagnestream — agent instructions

This file is the machine entry point. The project brain is an Obsidian vault at `brain/`.

## Before you touch code

1. Read `brain/01-Session-State.md` — what is true right now, and the next action.
2. Read `brain/05-Ops/Environment-and-Gotchas.md` — the traps that cost hours.
3. Read the sprint note for the work you are doing: `brain/03-Sprints/`.

## Before you finish a session

1. Rewrite `brain/01-Session-State.md`. Rewrite, never append.
2. If you made an architectural decision, add an ADR in `brain/04-Decisions/` using `brain/Templates/ADR.md`.
3. Tick the sprint tasks you closed in `brain/03-Sprints/`.
4. Run `python3 brain/scripts/check-vault.py` — it must exit 0.

## Hard rules for this machine

- `export PATH="/home/champagnejesus/node-v22.23.4-linux-x64/bin:$PATH"` in every shell command.
- No Docker, no `sudo`, no system Postgres. Portable Postgres recipe is in `brain/05-Ops/Environment-and-Gotchas.md`.
- Kill port 3000 with `fuser -k 3000/tcp`. **Never** `pkill -f "next dev"` — it kills the calling shell.
- `DATABASE_URL` uses `127.0.0.1`, never `localhost`.
- `.env` must exist in four places: repo root, `apps/web`, `apps/docs`, `packages/db`.

## Non-obvious codebase rules

- Internal packages are consumed as TypeScript source (`main: ./src/index.ts`). Never enable `declaration` in `apps/web`, `apps/docs`, or `packages/auth` — it reintroduces TS2742.
- Every package is pinned to ESLint 10.9.1. Mixed versions break config loading, not linting.
- `@repo/catalog` is server-only. Importing it in a client component breaks the build.
- In `apps/web`, import the UI button from `@/components/ui/button`, not `@repo/ui/button`.

## Definition of green

`pnpm lint`, `pnpm check-types`, `pnpm build` all pass, plus the vault check. Do not claim a sprint is closed without pasting the actual results.
