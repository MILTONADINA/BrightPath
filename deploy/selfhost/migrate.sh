#!/usr/bin/env bash
# Applies supabase/migrations to the self-hosted database, in filename order.
#
# Usage: ./migrate.sh [--force]
#   Refuses unless the target has no tables in schemas public or app_private.
#   --force allows a non-empty target; migrations then fail on the first object that already exists.
#   Refuses unless GoTrue's objects exist (auth.users, auth.uid(), auth.jwt(), auth.email()). Migrations
#   reference them, and GoTrue creates them on startup, so start db and auth first (see README).
#   Stops at the first failing file. Migrations are not wrapped in one transaction, because some
#   statements cannot run inside a transaction block.
# Environment: MIGRATIONS_DIR (default: ../../supabase/migrations), BP_DB_CONTAINER (see lib-db.sh).
set -euo pipefail

SELFHOST_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

FORCE=0
case "${1:-}" in
  "") ;;
  --force) FORCE=1 ;;
  *) echo "usage: $0 [--force]" >&2; exit 2 ;;
esac

MIGRATIONS_DIR="${MIGRATIONS_DIR:-$SELFHOST_DIR/../../supabase/migrations}"
[ -d "$MIGRATIONS_DIR" ] || { log "no migrations directory: $MIGRATIONS_DIR"; exit 1; }

files=""
count=0
for path in "$MIGRATIONS_DIR"/*.sql; do
  [ -f "$path" ] || continue
  name="$(basename "$path")"
  if [[ ! "$name" =~ ^[0-9]{14}_[a-z0-9_]+\.sql$ ]]; then
    log "refusing: migration name does not match YYYYMMDDHHMMSS_description.sql: $name"
    exit 1
  fi
  files="$files$path"$'\n'
  count=$((count + 1))
done
[ "$count" -gt 0 ] || { log "no migrations found in $MIGRATIONS_DIR"; exit 1; }
# Filename order. The timestamp prefix makes lexical order the apply order.
files="$(printf '%s' "$files" | LC_ALL=C sort)"

has_auth="$(db_scalar "SELECT to_regclass('auth.users') IS NOT NULL AND to_regprocedure('auth.uid()') IS NOT NULL AND to_regprocedure('auth.jwt()') IS NOT NULL AND to_regprocedure('auth.email()') IS NOT NULL")"
if [ "$has_auth" != "t" ]; then
  log "refusing: GoTrue objects are missing (auth.users, auth.uid(), auth.jwt(), auth.email()). Start db and auth first so GoTrue creates them."
  exit 1
fi

existing="$(db_scalar "SELECT count(*) FROM information_schema.tables WHERE table_schema IN ('public','app_private') AND table_type = 'BASE TABLE'")"
if [ "$existing" != "0" ] && [ "$FORCE" -ne 1 ]; then
  log "refusing: target has $existing table(s) in public/app_private. Use --force only on a database you intend to change."
  exit 1
fi

applied=0
while IFS= read -r path; do
  [ -n "$path" ] || continue
  # Pin search_path to the hosted Supabase default. The image's supabase_admin path also contains auth, and then
  # Postgres deparses auth.uid() as uid() in stored policies. Migration 20260822132000 asserts the policy text.
  if ! { printf '%s\n' "SET search_path TO \"\$user\", public, extensions;"; cat "$path"; } \
    | db_exec psql -X -q -v ON_ERROR_STOP=1 -U "$BP_DB_ADMIN" -d postgres; then
    log "failed: $(basename "$path") (applied $applied before it)"
    exit 1
  fi
  applied=$((applied + 1))
done <<< "$files"

log "applied $applied migration(s) from $MIGRATIONS_DIR"
