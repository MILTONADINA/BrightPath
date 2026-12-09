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
trap 'rm -f "$work"/dump.custom "$work"/manifest.tsv "$work"/roles.sql "$work"/storage.tar; if [ -d "$work" ] && [ -z "$(ls -A "$work")" ]; then rmdir "$work"; fi' EXIT

log "unpacking $(basename "$archive")"
unpack_archive "$archive" "$work"

# Refuse an unavailable target before changing the database. Explicit host-directory
# restores may create the directory; named volumes use the stopped service's mount.
if [ -f "$work/storage.tar" ]; then
  if [ -n "${BP_STORAGE_DIR:-}" ]; then mkdir -p "$BP_STORAGE_DIR"; fi
  storage_check || exit 1
fi

log "creating roles the dump needs that the database lacks"
restore_missing_roles "$work/roles.sql" || exit 1

log "restoring into database (clean restore)"
if ! restore_dump "$work/dump.custom"; then
  log "pg_restore reported errors; database state is partial. Re-run after fixing the cause."
  exit 1
fi

# Storage objects go back into the directory the Storage container mounts. Existing files not in the archive
# are left alone; the restored Storage metadata decides which objects are referenced.
if [ -f "$work/storage.tar" ]; then
  log "restoring Storage objects and extended attributes into the data mount"
  storage_tar x < "$work/storage.tar" || { log "Storage restore failed; database is restored but objects are not"; exit 1; }
else
  log "archive has no storage.tar (made before Storage archiving, or with the s3 backend): restore Storage objects from their own source if any"
fi

log "sanity check: row counts against manifest"
if verify_counts "$work/manifest.tsv"; then
  log "restore ok"
else
  log "restore finished with row count mismatches"
  exit 1
fi
