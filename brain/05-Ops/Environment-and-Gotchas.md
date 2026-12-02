---
type: ops
status: active
updated: 2026-12-01
tags: [ops, gotchas, environment]
---

# Environment and gotchas

Every item here cost real time at least once. Read before debugging anything.

## 1. Node is not on PATH

Node lives at `/home/champagnejesus/node-v22.23.4-linux-x64/bin`. Every non-interactive shell must export it first or `pnpm` is not found:

```bash
export PATH="/home/champagnejesus/node-v22.23.4-linux-x64/bin:$PATH"
```

## 2. No Docker, no system Postgres

This WSL distro has neither. `sudo` is unavailable. Do not plan around them.

### Portable Postgres (the working recipe)

`theseus-rs/postgresql-binaries`, release **19.0.0**, asset `postgresql-19.0.0-x86_64-unknown-linux-gnu.tar.gz` (~40 MB). Full server binaries including `initdb`, `pg_ctl`, `psql`.

```bash
export PGROOT=/tmp/opencode/pg/postgresql-19.0.0-x86_64-unknown-linux-gnu
export PGDATA=/tmp/opencode/pgdata
export LD_LIBRARY_PATH=$PGROOT/lib:$LD_LIBRARY_PATH

mkdir -p /tmp/opencode/pg && cd /tmp/opencode/pg
curl -sL -o pg.tar.gz https://github.com/theseus-rs/postgresql-binaries/releases/download/19.0.0/postgresql-19.0.0-x86_64-unknown-linux-gnu.tar.gz
tar xzf pg.tar.gz

$PGROOT/bin/initdb -D $PGDATA -U watched --auth=trust -E UTF8 --locale=C
$PGROOT/bin/pg_ctl -D $PGDATA -l /tmp/opencode/pg.log \
  -o "-p 5432 -k /tmp/opencode -c listen_addresses=127.0.0.1" start
$PGROOT/bin/createdb -h 127.0.0.1 -U watched watched
```

Restart later (data survives until `/tmp` is wiped):

```bash
$PGROOT/bin/pg_ctl -D $PGDATA -l /tmp/opencode/pg.log \
  -o "-p 5432 -k /tmp/opencode -c listen_addresses=127.0.0.1" start
```

Stop: `$PGROOT/bin/pg_ctl -D $PGDATA stop`.

**Use `127.0.0.1`, never `localhost`.** `listen_addresses` is bound to IPv4 only; `localhost` can resolve to `::1` and the connection silently fails.

### Fallback: Ubuntu packages, no network to GitHub

`brain/scripts/dev-postgres.sh` runs a user-space PostgreSQL 18 built from the
Ubuntu packages (`apt-get download` works without sudo). It lives in
`~/.local/share/champagnestream-pg` and patches the hardcoded
`/usr/share/postgresql/18` path to a writable location, because the binaries are
compiled for a system install.

```bash
brain/scripts/dev-postgres.sh init     # first time only
brain/scripts/dev-postgres.sh start    # later
brain/scripts/dev-postgres.sh status
brain/scripts/dev-postgres.sh psql -c "select 1"
```

Set `PGPORT=5433` to run it alongside the portable install.

## 2b. `/tmp` gets swept — Postgres and its data disappear

Symptom: `P1001 Can't reach database server at 127.0.0.1:5432`, and `/tmp/opencode/pg` no longer exists at all. Nothing is wrong with the config: the temporary tree was cleaned. Re-run the full recipe in §2 — download, `initdb`, start, `createdb`, then `migrate deploy` + `db:seed`. About two minutes.

If the migration folder already contains `0_init` and later deltas, `migrate deploy` replays all of them in order. Do not regenerate `0_init`.

## 3. Killing the dev server without killing your shell

```bash
fuser -k 3000/tcp
```

Never `pkill -f "next dev"` — the pattern also matches the shell running the command, and the tool call dies with the server. `pkill -f next-server` is safer but `fuser` is deterministic.

Starting it in the background so it survives the call:

```bash
setsid nohup pnpm --filter web dev > /tmp/opencode/dev.log 2>&1 < /dev/null &
```

## 4. `.env` files: one file, three symlinks

Both Prisma and Next.js resolve `.env` from their own working directory, not
from the repo root:

- `prisma` (run in `packages/db`) reads `packages/db/.env`.
- Next.js reads `apps/web/.env` and `apps/docs/.env`.

So the repo root `.env` is the single source of truth and the other three are
symlinks to it:

```bash
apps/web/.env    -> ../../.env
apps/docs/.env   -> ../../.env
packages/db/.env -> ../../.env
```

Edit only the root `.env`; every consumer sees the change. If a tool ever
replaces one of these files with a regular file, recreate the symlink — otherwise
you will chase a secret that "is set" but never reaches the process.

All four paths are gitignored; production values live in the Vercel dashboard.

## 4b. Email delivery (Resend)

`packages/auth/src/email.ts` posts to `https://api.resend.com/emails` with
`RESEND_API_KEY` and `EMAIL_FROM`. With `onboarding@resend.dev` as the sender,
Resend only delivers to the email address that owns the account. Verify a domain
before production. The current key is send-only, so `GET /emails/:id` returns
`401 restricted_api_key` — that is expected, not a bug.


## 5. TS2742 with declaration emit

Symptom: every component fails with "The inferred type of 'X' cannot be named without a reference to `.pnpm/@types+react@19...`".

Cause: declaration emit on a package consumed as TS source. Fix: `"declaration": false`, `"declarationMap": false` in `apps/web/tsconfig.json`, `apps/docs/tsconfig.json`, `packages/auth/tsconfig.json`. See [[ADR-0004-packages-as-ts-source]].

## 6. ESLint config load failure

`Key "no-unassigned-vars": Could not find ... in plugin "@"` means ESLint 9 is resolving against a 10-era shared config. Every package must be on **10.9.1**. Re-run `pnpm install` after changing pins. See [[ADR-0007-eslint10-and-toolchain-pins]].

## 7. `next typegen` before `tsc` in apps

`apps/docs` runs `next typegen && tsc --noEmit` — Next 15-style route types must exist before typechecking. If `.next/types` is stale after deleting `app/`, typecheck fails on phantom routes. `rm -rf .next` and rerun.

## 8. pnpm 11 build-script approvals

Prisma and esbuild need post-install scripts. `pnpm approve-builds --all` once per clone, otherwise `prisma generate` produces a client that fails at runtime with a vague engine error.

## 8b. shaka-player has no module types

`shaka-player@4.7.0` resolves to `dist/shaka-player.compiled.d.ts`, which is an ambient script with no exports → `TS2306: File ... is not a module`. Fix is in place: `packages/player/src/shaka.d.ts` declares the narrow surface, and **both** `packages/player/tsconfig.json` and `apps/web/tsconfig.json` map `shaka-player` to it through `paths`. If you add a shaka call, extend that declaration.

## 8c. Google Fonts are blocked here

`next/font` requests to `fonts.gstatic.com` fail in this sandbox. Build and runtime still work (fallback fonts); the log noise is not a bug in the app.

## 8c-bis. `next/image` rejects third-party hosts

AniList episode thumbnails come from whatever CDN the streaming site uses (`img1.ak.crunchyroll.com`, HIDIVE, YouTube). `next/image` throws `Invalid src prop ... hostname is not configured` and takes the whole page down with it.

Do not maintain an allowlist per provider — it grows every season. Use `unoptimized` on stills that are already ~300px and come from an unknown host. TMDB and AniList CDN images stay optimized because both hosts are configured in `next.config` and both actually benefit.

## 8d. Never run `pnpm build` while `next dev` is live

The build writes to the same `.next` directory the dev server is reading. Afterward the dev server throws:

```
TypeError: __webpack_modules__[moduleId] is not a function
```

…on every route, with a stack trace that points at webpack internals and tells you nothing. It looks like a code bug and is not one. Fix: `fuser -k 3000/tcp`, `rm -rf apps/web/.next`, restart. Cost: about a minute; the wrong diagnosis costs an hour.

## 9. Git root is the parent directory

The repo root is `/home/champagnejesus/proyectos/portafolio`, not `watched-clone/`. CI lives at `.github/workflows/watched-clone-ci.yml` with `working-directory: watched-clone`.

## 10. Everything is uncommitted

As of 2026-12-01 there is no commit. `git status` will show the entire project as untracked. Do not assume history exists; nothing can be recovered with `git checkout`.

Related: [[Commands]], [[Env-Vars]].
