#!/usr/bin/env bash
# Restores an encrypted backup archive into the self-hosted database. DESTRUCTIVE.
#
# Usage: ./backup/restore.sh <brightpath-*.tar.enc> --force
#   --force is required. The dump is restored with --clean --if-exists, which drops and recreates
#   every object it contains (including auth and storage schemas).
#   Stop the API and the Supabase services first, so nothing writes during the restore:
#     docker compose stop backend caddy api-gw rest storage auth
#   Afterwards, start them again and compare with the sanity check printed at the end.
#   Rehearse on a scratch container first: backup/restore-drill.sh.
set -euo pipefail

BACKUP_DIR_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
SELFHOST_DIR="$(cd "$BACKUP_DIR_SCRIPT/.." && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

usage() { echo "usage: $0 <archive.tar.enc> --force" >&2; exit 2; }
[ "$#" -eq 2 ] && [ "$2" = "--force" ] || usage
archive="$1"
[ -f "$archive" ] || { log "no such archive: $archive"; exit 1; }
[ -n "${BP_BACKUP_KEY_FILE:-}" ] && [ -f "$BP_BACKUP_KEY_FILE" ] || { log "BP_BACKUP_KEY_FILE is not set or not a file"; exit 1; }

work="$(mktemp -d "${TMPDIR:-/tmp}/bp-restore.XXXXXX")"
trap 'rm -f "$work"/dump.custom "$work"/manifest.tsv; if [ -d "$work" ] && [ -z "$(ls -A "$work")" ]; then rmdir "$work"; fi' EXIT

log "unpacking $(basename "$archive")"
unpack_archive "$archive" "$work"

log "restoring into database (clean restore)"
if ! db_exec pg_restore -U "$BP_DB_ADMIN" -d postgres --clean --if-exists --no-owner < "$work/dump.custom"; then
  log "pg_restore reported errors; database state is partial. Re-run after fixing the cause."
  exit 1
fi

log "sanity check: row counts against manifest"
if verify_counts "$work/manifest.tsv"; then
  log "restore ok"
else
  log "restore finished with row count mismatches"
  exit 1
fi
