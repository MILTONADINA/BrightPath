#!/usr/bin/env bash
# Restore drill: restores a backup archive into a throwaway container and checks row counts.
# Nothing here touches the running stack. The container gets no network, no published ports and a
# random password that is never printed. It is removed on exit, pass or fail.
#
# Usage: ./backup/restore-drill.sh [archive.tar.enc]
#   Default archive: newest brightpath-*.tar.enc in BP_BACKUP_DIR.
# Environment: BP_BACKUP_KEY_FILE (required), BP_BACKUP_DIR, BP_DRILL_IMAGE
#   (default supabase/postgres:17.6.1.136, the image pinned in docker-compose.yml).
set -euo pipefail

BACKUP_DIR_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
SELFHOST_DIR="$(cd "$BACKUP_DIR_SCRIPT/.." && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

BP_BACKUP_DIR="${BP_BACKUP_DIR:-/var/backups/brightpath}"
IMAGE="${BP_DRILL_IMAGE:-supabase/postgres:17.6.1.136}"

[ -n "${BP_BACKUP_KEY_FILE:-}" ] && [ -f "$BP_BACKUP_KEY_FILE" ] || { log "BP_BACKUP_KEY_FILE is not set or not a file"; exit 1; }
command -v docker >/dev/null 2>&1 || { log "docker not found"; exit 1; }
docker info >/dev/null 2>&1 || { log "docker daemon is not reachable"; exit 1; }

if [ "$#" -ge 1 ]; then
  archive="$1"
else
  # Names embed a UTC timestamp, so lexical order is chronological.
  archive="$(find "$BP_BACKUP_DIR" -maxdepth 1 -name 'brightpath-*.tar.enc' | sort | tail -n 1)"
fi
[ -n "$archive" ] && [ -f "$archive" ] || { log "no archive to drill"; exit 1; }

umask 077
work="$(mktemp -d "${TMPDIR:-/tmp}/bp-drill.XXXXXX")"
envf="$(mktemp "${TMPDIR:-/tmp}/bp-drill-env.XXXXXX")"
cid=""
cleanup() {
  local rc=$?
  # A failed removal is reported and fails the run, but never replaces the drill's own status.
  if [ -n "$cid" ] && ! docker rm -f "$cid" >/dev/null 2>&1; then
    log "drill container $cid was not removed; remove it with: docker rm -f $cid"
    if [ "$rc" -eq 0 ]; then rc=1; fi
  fi
  rm -f "$envf" "$work"/dump.custom "$work"/manifest.tsv "$work"/storage.tar
  if [ -d "$work" ] && [ -z "$(ls -A "$work")" ]; then rmdir "$work"; fi
  exit "$rc"
}
trap cleanup EXIT

# The password is written to a mode-600 env file and never printed.
printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 16)" > "$envf"
chmod 600 "$envf"

name="bp-restore-drill-$(date -u +%Y%m%d%H%M%S)-$$"
started="$(date +%s)"
log "starting throwaway container $name from $IMAGE"
cid="$(docker run -d --name "$name" --network none --env-file "$envf" "$IMAGE")"
export BP_DB_CONTAINER="$name"

# Ready means two consecutive successful queries, so the first-boot temporary server does not count.
ready=0
for _ in $(seq 1 90); do
  if db_exec psql -X -A -t -U "$BP_DB_ADMIN" -d postgres -c 'SELECT 1' >/dev/null 2>&1; then
    ready=$((ready + 1))
    [ "$ready" -ge 2 ] && break
  else
    ready=0
  fi
  sleep 2
done
[ "$ready" -ge 2 ] || { log "database did not become ready"; exit 1; }

log "unpacking $(basename "$archive")"
unpack_archive "$archive" "$work"

log "restoring"
if ! db_exec pg_restore -U "$BP_DB_ADMIN" -d postgres --clean --if-exists --no-owner < "$work/dump.custom"; then
  log "drill FAIL: pg_restore reported errors"
  exit 1
fi

if verify_counts "$work/manifest.tsv"; then
  elapsed=$(( $(date +%s) - started ))
  log "drill PASS: $(basename "$archive") restored and row counts match manifest (${elapsed}s, container removed on exit)"
else
  log "drill FAIL: row count mismatch"
  exit 1
fi
