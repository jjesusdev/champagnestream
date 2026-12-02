#!/usr/bin/env bash
# Local PostgreSQL for champagnestream development.
#
# This machine has no Docker and no system PostgreSQL, so we keep a user-space
# PostgreSQL 18 install under ~/.local/share/champagnestream-pg. The binaries
# and share files are extracted from the Ubuntu packages:
#
#   cd /tmp && apt-get download postgresql-18 libpq5 liburing2
#   dpkg-deb -x postgresql-18_*.deb root
#   dpkg-deb -x libpq5_*.deb root
#   dpkg-deb -x liburing2_*.deb root
#   cp -r root/usr/lib/postgresql/18 ~/.local/share/champagnestream-pg/pg18
#   cp -r root/usr/share/postgresql/18 ~/.local/share/champagnestream-pg/pg18/share/postgresql/
#   cp -r root/usr/lib/x86_64-linux-gnu/* ~/.local/share/champagnestream-pg/lib/
#
# The Ubuntu binaries hardcode /usr/share/postgresql/18. Since we cannot write
# there, the binaries are patched in place to point at a same-length path
# (/tmp/opencode/pg/share18) which this script keeps symlinked to the extracted
# share directory. Original binaries are preserved as *.orig.
#
# Usage: brain/scripts/dev-postgres.sh {init|start|stop|status|psql}

set -euo pipefail

BASE="${HOME}/.local/share/champagnestream-pg"
PGBIN="${BASE}/pg18/bin"
PGSHARE="${BASE}/pg18/share/postgresql/18"
PGDATA="${BASE}/data"
PGLOG="${BASE}/postgres.log"
PORT="${PGPORT:-5432}"
PATCHED_SHARE="/tmp/opencode/pg/share18"

export LD_LIBRARY_PATH="${BASE}/lib${LD_LIBRARY_PATH:+:${LD_LIBRARY_PATH}}"

ensure_share() {
  mkdir -p "$(dirname "${PATCHED_SHARE}")"
  ln -sfn "${PGSHARE}" "${PATCHED_SHARE}"

  # Idempotently point the binaries at the writable share path.
  python3 - "${PGBIN}" "${PATCHED_SHARE}" <<'PY'
import os, shutil, sys

bindir, new_path = sys.argv[1], sys.argv[2]
old = b"/usr/share/postgresql/18"
new = new_path.encode()
if len(old) != len(new):
    raise SystemExit(f"share path must be {len(old)} bytes: {new_path}")

for name in ("postgres", "initdb"):
    path = os.path.join(bindir, name)
    if not os.path.exists(path):
        continue
    data = open(path, "rb").read()
    if old not in data:
        continue
    backup = path + ".orig"
    if not os.path.exists(backup):
        shutil.copy2(path, backup)
    open(path, "wb").write(data.replace(old, new))
PY
}

case "${1:-status}" in
  init)
    ensure_share
    if [ -d "${PGDATA}" ]; then
      echo "data directory already exists: ${PGDATA}"
      exit 0
    fi
    "${PGBIN}/initdb" -D "${PGDATA}" -U postgres --locale=C --encoding=UTF8 -L "${PGSHARE}"
    "${PGBIN}/pg_ctl" -D "${PGDATA}" -l "${PGLOG}" -o "-p ${PORT} -k /tmp" start
    "${PGBIN}/psql" -h 127.0.0.1 -p "${PORT}" -U postgres -v ON_ERROR_STOP=1 <<'SQL'
CREATE ROLE watched LOGIN PASSWORD 'watched' CREATEDB;
CREATE DATABASE watched OWNER watched;
SQL
    echo "postgres ready on 127.0.0.1:${PORT}"
    ;;
  start)
    ensure_share
    "${PGBIN}/pg_ctl" -D "${PGDATA}" -l "${PGLOG}" -o "-p ${PORT} -k /tmp" start
    ;;
  stop)
    "${PGBIN}/pg_ctl" -D "${PGDATA}" stop
    ;;
  status)
    "${PGBIN}/pg_ctl" -D "${PGDATA}" status
    ;;
  psql)
    shift
    "${PGBIN}/psql" -h 127.0.0.1 -p "${PORT}" -U watched -d watched "$@"
    ;;
  *)
    echo "usage: $0 {init|start|stop|status|psql}" >&2
    exit 1
    ;;
esac
