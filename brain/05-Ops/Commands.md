---
type: ops
status: active
updated: 2026-12-01
tags: [ops, commands]
---

# Commands

Copy-paste correct for this machine. `export PATH=...` is implicit in every block below — do not omit it in a fresh shell.

```bash
export PATH="/home/champagnejesus/node-v22.23.4-linux-x64/bin:$PATH"
cd /home/champagnejesus/proyectos/portafolio/watched-clone
```

## Everyday

| Goal | Command |
|---|---|
| Install | `pnpm install` |
| Everything at once | `pnpm dev` |
| Just the web app | `pnpm --filter web dev` |
| Types across the graph | `pnpm check-types` |
| Lint across the graph | `pnpm lint` |
| Production build | `pnpm build` |
| Format | `pnpm format` |

## Database

| Goal | Command | Notes |
|---|---|---|
| Generate client | `pnpm --filter @repo/db db:generate` | after schema edits or fresh clone |
| Apply migrations | `pnpm --filter @repo/db exec prisma migrate deploy` | CI and releases |
| Create a migration | `pnpm --filter @repo/db exec prisma migrate dev --name <thing>` | local, with a live DB |
| Push without migration | `pnpm --filter @repo/db db:push` | throwaway DBs only |
| Seed | `pnpm --filter @repo/db db:seed` | `demo@watched.local` / `watched12345` |
| Studio | `pnpm --filter @repo/db db:studio` | GUI on :5555 |
| Validate schema | `pnpm --filter @repo/db exec prisma validate` | needs `packages/db/.env` |

Seed credentials are demo-only and idempotent (upserts). Re-running is safe.

## Portable Postgres

Full recipe in [[Environment-and-Gotchas]] §2. Short form:

```bash
export PGROOT=/tmp/opencode/pg/postgresql-19.0.0-x86_64-unknown-linux-gnu
export PGDATA=/tmp/opencode/pgdata
$PGROOT/bin/pg_ctl -D $PGDATA -o "-p 5432 -k /tmp/opencode -c listen_addresses=127.0.0.1" -l /tmp/opencode/pg.log start
$PGROOT/bin/psql -h 127.0.0.1 -U watched -d watched -c '\dt'
```

## Dev server lifecycle

```bash
# start detached, survives the tool call
setsid nohup pnpm --filter web dev > /tmp/opencode/dev.log 2>&1 < /dev/null &

# stop — never pkill -f "next dev"
fuser -k 3000/tcp

# check
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/home
```

## Smoke test routes

```bash
for p in / /home /movies /shows /anime /live-tv "/search?q=dune" /auth/signin /auth/register /api/auth/session /browse/movie/693134; do
  printf '%-26s %s\n' "$p" "$(curl -s -o /dev/null -w '%{http_code}' --max-time 40 "http://localhost:3000$p")"
done
```

Expected: `/` → 307, everything else → 200.

## Auth round trip

```bash
JAR=/tmp/jar.txt; rm -f $JAR; EMAIL="t$(date +%s)@watched.local"
curl -s -X POST localhost:3000/api/auth/register -H 'content-type: application/json' \
  -d "{\"name\":\"T\",\"email\":\"$EMAIL\",\"password\":\"watched12345\"}"
CSRF=$(curl -s -c $JAR localhost:3000/api/auth/csrf | grep -o '"csrfToken":"[^"]*"' | cut -d'"' -f4)
curl -s -b $JAR -c $JAR -X POST localhost:3000/api/auth/callback/credentials \
  -d "csrfToken=$CSRF" -d "email=$EMAIL" -d "password=watched12345" -d "callbackUrl=http://localhost:3000/home"
curl -s -b $JAR localhost:3000/api/auth/session
```

## Vault integrity

```bash
python3 brain/scripts/check-vault.py
```

Exits non-zero on a broken wikilink, missing frontmatter, or an unreachable note.

## CI equivalent, locally

```bash
pnpm install --frozen-lockfile \
  && pnpm --filter @repo/db db:generate \
  && pnpm lint && pnpm check-types \
  && pnpm --filter @repo/db exec prisma migrate deploy \
  && pnpm --filter @repo/db db:seed \
  && pnpm build
```

See [[Env-Vars]] for what must be set first.
