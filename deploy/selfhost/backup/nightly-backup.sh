#!/usr/bin/env bash
# Nightly backup for the self-hosted stack. Runs pg-dump-hourly.sh once, then keeps only the newest
# BP_NIGHTLY_KEEP archives (default 7) in BP_BACKUP_DIR, each with its authentication and checksum sidecars.
#
# Run from host cron; see backup/crontab.nightly.example.
# Environment: the same as pg-dump-hourly.sh (BP_BACKUP_KEY_FILE, BP_BACKUP_DIR, BP_REMOTES or
# BP_ALLOW_LOCAL_ONLY, and so on), plus:
#   BP_NIGHTLY_KEEP  archives to keep, a whole number >= 1 (default 7).
#   BP_DB_WAIT_SECONDS  how long to wait for the database container to answer before the dump (default 120).
# Exit status: 0 when the backup is published and older archives are pruned; 1 otherwise. Every failure
# prints a "nightly backup FAILED" line on stderr. Pruning runs only after a successful backup, so a
# failed run never removes an archive.
set -euo pipefail

BACKUP_DIR_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib-db.sh
. "$BACKUP_DIR_SCRIPT/../lib-db.sh"

BP_NIGHTLY_KEEP="${BP_NIGHTLY_KEEP:-7}"

fail() { log "nightly backup FAILED: $*"; exit 1; }
trap 'log "nightly backup FAILED: unexpected error at line $LINENO"' ERR

case "$BP_NIGHTLY_KEEP" in
  *[!0-9]*) fail "BP_NIGHTLY_KEEP must be a whole number (got '$BP_NIGHTLY_KEEP')" ;;
esac
[ "$BP_NIGHTLY_KEEP" -ge 1 ] || fail "BP_NIGHTLY_KEEP must be at least 1"

log "nightly backup starting (keep $BP_NIGHTLY_KEEP)"
# Service order: cron can fire while the stack is still booting after a reboot. Wait for the database
# container to answer instead of failing the night's backup because pg_dump ran too early. The dump itself
# runs inside that container (lib-db.sh db_exec), so no host name, published port or external network is used.
db_wait || fail "the database container is not answering; no archive was pruned"

# pg-dump-hourly.sh also prunes local archives by age (BP_LOCAL_KEEP_DAYS, default 7). One archive a
# night means the count-based retention below needs at least BP_NIGHTLY_KEEP + 1 days, or the age
# cleanup would delete archives this wrapper is meant to keep. Never lower an operator's longer value.
local_keep_days="${BP_LOCAL_KEEP_DAYS:-7}"
case "$local_keep_days" in *[!0-9]*|'') fail "BP_LOCAL_KEEP_DAYS must be a whole number (got '$local_keep_days')" ;; esac
if [ "$local_keep_days" -le "$BP_NIGHTLY_KEEP" ]; then local_keep_days=$((BP_NIGHTLY_KEEP + 1)); fi
export BP_LOCAL_KEEP_DAYS="$local_keep_days"
if ! "$BACKUP_DIR_SCRIPT/pg-dump-hourly.sh"; then
  fail "pg-dump-hourly.sh exited non-zero; no archive was pruned"
fi

# Archive names embed a UTC timestamp, so lexical order is chronological. Only published archives match
# brightpath-*.tar.enc; a partial file (.partial.*) is never counted or pruned here.
backup_dir="${BP_BACKUP_DIR:-/var/backups/brightpath}"
archives="$(find "$backup_dir" -maxdepth 1 -name 'brightpath-*.tar.enc' -type f | LC_ALL=C sort)"
total="$(printf '%s' "$archives" | grep -c '' || true)"

if [ "$total" -gt "$BP_NIGHTLY_KEEP" ]; then
  drop=$((total - BP_NIGHTLY_KEEP))
  printf '%s\n' "$archives" | head -n "$drop" | while IFS= read -r old; do
    [ -n "$old" ] || continue
    rm -f -- "$old" "$old.sha256" "$old.hmac"
    log "pruned $(basename "$old")"
  done
fi

log "nightly backup ok: $(( total > BP_NIGHTLY_KEEP ? BP_NIGHTLY_KEEP : total )) archive(s) kept in $backup_dir"
