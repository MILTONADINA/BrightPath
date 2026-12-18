#!/usr/bin/env bash
# Restore drill: restores a backup archive into a throwaway container and checks row counts.
# Nothing here touches the running stack. The container gets no network, no published ports and a
# random password that is never printed. It is removed on exit, pass or fail.
#
# Usage: ./backup/restore-drill.sh [archive.tar.enc]
#   Default archive: newest brightpath-*.tar.enc in BP_BACKUP_DIR.
# Environment: BP_BACKUP_KEY_FILE (required), BP_BACKUP_DIR, BP_DRILL_IMAGE
#   (default supabase/postgres:17.6.1.136, the image pinned in docker-compose.yml),
#   BP_DRILL_CONTAINER_PREFIX (default bp-restore-drill): the throwaway container is named
#   <prefix>-<UTC stamp>-<pid>. A caller authorized for one Compose project passes
#   "<project>-restore-drill" so the drill stays inside that project's name space.
#
# Rehearsal receipt (feature 81 FR-002, docs/ops/recovery-rehearsals/README.md):
#   BP_DRILL_RECEIPT_OUT       write a receipt to this path when the drill passes.
#   BP_DRILL_ARTIFACT_DIGEST   digest of the exact release artifact rehearsed (blank if unset).
#   BP_DRILL_REAL_ARTIFACT     "true" only when the archive is a real production backup.
#   BP_DRILL_SIGNAL_REF        production signal that detects this failure.
#   BP_DRILL_EFFECTS_RECONCILED / BP_DRILL_EFFECTS_REISSUED
#                              counts from the post-restore reconciliation report.
#   BP_BACKUP_HEARTBEAT_AT     last successful backup heartbeat (ISO UTC).
# Anything the drill cannot measure stays blank or null, so the evaluator
# (scripts/evaluate-recovery-rehearsal.mjs) fails the receipt until it is supplied.
# Measured: failureAt = drill start, serviceRestoredAt = row counts verified,
# lastRecoverablePointAt = the UTC instant in the archive name.
set -euo pipefail

BACKUP_DIR_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
SELFHOST_DIR="$(cd "$BACKUP_DIR_SCRIPT/.." && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

BP_BACKUP_DIR="${BP_BACKUP_DIR:-/var/backups/brightpath}"
IMAGE="${BP_DRILL_IMAGE:-supabase/postgres:17.6.1.136}"
DRILL_PREFIX="${BP_DRILL_CONTAINER_PREFIX:-bp-restore-drill}"
# A Docker container-name stem only: refused before any docker call.
[[ "$DRILL_PREFIX" =~ ^[a-z0-9][a-z0-9_.-]{0,62}$ ]] || { log "BP_DRILL_CONTAINER_PREFIX must match ^[a-z0-9][a-z0-9_.-]{0,62}\$"; exit 1; }

[ -n "${BP_BACKUP_KEY_FILE:-}" ] && [ -f "$BP_BACKUP_KEY_FILE" ] || { log "BP_BACKUP_KEY_FILE is not set or not a file"; exit 1; }
command -v docker >/dev/null 2>&1 || { log "docker not found"; exit 1; }
docker info >/dev/null 2>&1 || { log "docker daemon is not reachable"; exit 1; }

json_str() { local v=${1//\\/\\\\}; v=${v//\"/\\\"}; printf '"%s"' "$v"; }
json_count() { if [[ "${1:-}" =~ ^[0-9]+$ ]]; then printf '%s' "$1"; else printf 'null'; fi; }
json_bool() { case "${1:-}" in true|false) printf '%s' "$1" ;; *) printf 'null' ;; esac; }
json_instant() { if [ -n "${1:-}" ]; then json_str "$1"; else printf 'null'; fi; }
epoch_of() { date -u -d "$1" +%s 2>/dev/null || date -u -j -f '%Y-%m-%dT%H:%M:%SZ' "$1" +%s 2>/dev/null || true; }
sha256_of() { if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi; }

# Feature 81 FR-002: one receipt per passing drill, bound to the artifact digest.
write_receipt() {
  local out="$1" base point_iso="" point_epoch="" rpo="" digest
  base="$(basename "$archive")"
  if [[ "$base" =~ ^brightpath-([0-9]{4})([0-9]{2})([0-9]{2})T([0-9]{2})([0-9]{2})([0-9]{2})Z\.tar\.enc$ ]]; then
    point_iso="${BASH_REMATCH[1]}-${BASH_REMATCH[2]}-${BASH_REMATCH[3]}T${BASH_REMATCH[4]}:${BASH_REMATCH[5]}:${BASH_REMATCH[6]}Z"
    point_epoch="$(epoch_of "$point_iso")"
    if [ -n "$point_epoch" ]; then rpo=$(( started - point_epoch )); fi
  fi
  digest="$(sha256_of "$archive")"
  {
    printf '{\n'
    printf '  "template": false,\n'
    printf '  "schema": "brightpath.recovery-rehearsal-receipt.v1",\n'
    printf '  "artifactDigest": %s,\n' "$(json_str "${BP_DRILL_ARTIFACT_DIGEST:-}")"
    printf '  "recoveryClass": "BACKUP_RESTORE",\n'
    printf '  "scenario": %s,\n' "$(json_str "restore-drill.sh: $base into throwaway $IMAGE, row counts verified; migrations and smoke E2E not covered")"
    printf '  "failureAt": %s,\n' "$(json_str "$started_iso")"
    printf '  "lastRecoverablePointAt": %s,\n' "$(json_instant "$point_iso")"
    printf '  "serviceRestoredAt": %s,\n' "$(json_str "$verified_iso")"
    printf '  "recordedAt": %s,\n' "$(json_str "$(date -u +%Y-%m-%dT%H:%M:%SZ)")"
    printf '  "measuredRtoSeconds": %s,\n' "$(json_count "$elapsed")"
    printf '  "measuredRpoSeconds": %s,\n' "$(json_count "$rpo")"
    printf '  "effectsReconciled": %s,\n' "$(json_count "${BP_DRILL_EFFECTS_RECONCILED:-}")"
    printf '  "effectsReissued": %s,\n' "$(json_count "${BP_DRILL_EFFECTS_REISSUED:-}")"
    printf '  "evidenceRef": %s,\n' "$(json_str "backup-archive:sha256:$digest")"
    printf '  "backupArchiveDigest": %s,\n' "$(json_str "sha256:$digest")"
    printf '  "realArtifact": %s,\n' "$(json_bool "${BP_DRILL_REAL_ARTIFACT:-}")"
    printf '  "signalRef": %s,\n' "$(json_str "${BP_DRILL_SIGNAL_REF:-}")"
    printf '  "runbookRef": "docs/ops/SELFHOST_RUNBOOK.md#33-restore-drill-monthly-u",\n'
    printf '  "heartbeatAt": %s\n' "$(json_instant "${BP_BACKUP_HEARTBEAT_AT:-}")"
    printf '}\n'
  } > "$out.partial.$$"
  mv "$out.partial.$$" "$out"
}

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
  rm -f "$envf" "$work"/dump.custom "$work"/manifest.tsv "$work"/roles.sql "$work"/storage.tar
  if [ -d "$work" ] && [ -z "$(ls -A "$work")" ]; then rmdir "$work"; fi
  exit "$rc"
}
trap cleanup EXIT

# The password is written to a mode-600 env file and never printed.
printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 16)" > "$envf"
chmod 600 "$envf"

name="${DRILL_PREFIX}-$(date -u +%Y%m%d%H%M%S)-$$"
started="$(date +%s)"
started_iso="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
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

log "creating roles the dump needs"
if ! restore_missing_roles "$work/roles.sql"; then
  log "drill FAIL: could not create the roles the dump needs"
  exit 1
fi

log "restoring"
if ! restore_dump "$work/dump.custom"; then
  log "drill FAIL: pg_restore reported errors"
  exit 1
fi

if verify_counts "$work/manifest.tsv"; then
  verified="$(date +%s)"
  verified_iso="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  elapsed=$(( verified - started ))
  log "drill PASS: $(basename "$archive") restored and row counts match manifest (${elapsed}s, container removed on exit)"
  if [ -n "${BP_DRILL_RECEIPT_OUT:-}" ]; then
    write_receipt "$BP_DRILL_RECEIPT_OUT"
    log "rehearsal receipt written to $BP_DRILL_RECEIPT_OUT (evaluate with scripts/evaluate-recovery-rehearsal.mjs)"
  fi
else
  log "drill FAIL: row count mismatch"
  exit 1
fi
