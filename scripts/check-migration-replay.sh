#!/usr/bin/env bash
# check-migration-replay.sh - INV-DATA-001 gate.
#
# Proves the committed supabase/migrations (+ seed.sql) rebuild the schema from an
# EMPTY local database, and that the rebuilt schema matches backend/prisma/schema.prisma
# (the schema introspected from the hosted DB).
#
#   bash scripts/check-migration-replay.sh            # replay + drift diff
#   bash scripts/check-migration-replay.sh --selftest # also proves a planted missing table is caught
#
# LOCAL DOCKER ONLY. The Prisma introspection URL is the hard-coded local Supabase
# Postgres (127.0.0.1); nothing hosted is contacted and nothing is written to
# backend/prisma/schema.prisma (the pulled schema goes to a temp dir).
#
# Exit: 0 clean | 1 replay failed or drift found | 2 environment cannot run the gate.
# Docker being down is exit 2, never a pass: a dead daemon must not look green.
#
# Replay = `supabase stop --no-backup` (drops the DB volume) then `supabase start`,
# which applies every migration + seed.sql to a brand-new database. The stack is
# left STOPPED on exit.
set -uo pipefail

ROOT=$(cd "$(dirname "$0")/.." && pwd)
cd "$ROOT" || exit 2
SELFTEST=0
[ "${1:-}" = "--selftest" ] && SELFTEST=1

WORK=$(mktemp -d "${TMPDIR:-/tmp}/migration-replay.XXXXXX")
DB_PORT=$(awk '/^\[db\]/{d=1;next} /^\[/{d=0} d && $1=="port"{print $3; exit}' supabase/config.toml)
PROJECT_ID=$(awk -F'"' '/^project_id/{print $2; exit}' supabase/config.toml)
DB_PORT=${DB_PORT:-54322}
LOCAL_URL="postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres"
DB_CONTAINER="supabase_db_${PROJECT_ID}"
SB=(pnpm exec supabase)

cleanup() {
  "${SB[@]}" stop --no-backup >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

if ! docker info >/dev/null 2>&1; then
  echo "check-migration-replay: Docker daemon is not reachable (start Docker Desktop). Refusing to pass." >&2
  exit 2
fi
[ -x backend/node_modules/.bin/prisma ] || { echo "check-migration-replay: backend deps missing (pnpm install)" >&2; exit 2; }

replay() {
  "${SB[@]}" stop --no-backup >/dev/null 2>&1 || true
  # start prints local API keys; keep its output in a log and show only on failure.
  if ! "${SB[@]}" start >"$WORK/start.log" 2>&1; then
    echo "REPLAY FAILED (supabase start). Last lines:" >&2
    grep -v -i "key\|secret\|jwt" "$WORK/start.log" | tail -25 >&2
    return 1
  fi
  echo "replay ok: $(grep -c '^Applying migration' "$WORK/start.log") migrations applied from empty"
}

pull() {
  local out=$1
  printf 'generator client {\n  provider = "prisma-client-js"\n}\n\ndatasource db {\n  provider = "postgresql"\n  schemas  = ["auth", "public"]\n}\n' >"$out"
  cat >"$WORK/prisma.config.ts" <<EOF
import { defineConfig } from '$ROOT/backend/node_modules/prisma/config';
export default defineConfig({
  schema: '$out',
  datasource: { url: '$LOCAL_URL' },
});
EOF
  (cd backend && pnpm exec prisma db pull --config "$WORK/prisma.config.ts" >"$WORK/pull.log" 2>&1) || {
    echo "prisma db pull failed:" >&2; tail -15 "$WORK/pull.log" >&2; return 1; }
}

drift() {
  node scripts/lib/prisma-schema-drift.mjs backend/prisma/schema.prisma "$1" \
    --allow scripts/migration-replay-known-divergence.txt
}

replay || exit 1
pull "$WORK/actual.prisma" || exit 1
drift "$WORK/actual.prisma" | grep -v '^REVERSE\|(allowed)$'
STATUS=${PIPESTATUS[0]}
if [ "$STATUS" -ne 0 ]; then echo "check-migration-replay: DRIFT (see FORWARD lines above)" >&2; exit 1; fi
echo "check-migration-replay: rebuilt schema matches backend/prisma/schema.prisma"

if [ "$SELFTEST" -eq 1 ]; then
  VICTIM=visitor_logs
  docker exec "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -qc "DROP TABLE public.${VICTIM} CASCADE" >/dev/null \
    || { echo "selftest: could not plant missing table" >&2; exit 1; }
  pull "$WORK/planted.prisma" || exit 1
  OUT=$(drift "$WORK/planted.prisma" 2>&1); RC=$?
  if [ "$RC" -ne 0 ] && grep -q "^FORWARD missing_table public\.${VICTIM}\$" <<<"$OUT"; then
    echo "selftest ok: planted missing table public.${VICTIM} was caught (exit $RC)"
  else
    echo "selftest FAILED: planted missing table public.${VICTIM} was NOT caught (exit $RC)" >&2
    exit 1
  fi
fi
exit 0
