#!/usr/bin/env bash
# Hourly logical backup: pg_dump (custom format) -> manifest of row counts -> tar -> AES-256 + HMAC-SHA256
# (encrypt-then-MAC, lib-db.sh) -> two offsite targets.
#
# Run from host cron, for example:
#   17 * * * * /opt/brightpath/deploy/selfhost/backup/pg-dump-hourly.sh >> /var/log/brightpath-backup.log 2>&1
#
# Environment:
#   BP_BACKUP_KEY_FILE   required. File holding the encryption passphrase (mode 600, stored off-box).
#   BP_BACKUP_DIR        local staging directory outside the repo (default /var/backups/brightpath).
#   BP_REMOTES           space-separated rclone destinations, e.g. "r2:brightpath/hourly oracle:brightpath/hourly".
#                        Must name two targets, one outside Cloudflare. See rclone.conf.example.
#   BP_ALLOW_LOCAL_ONLY  set to 1 only for tests. Without it an empty BP_REMOTES is a failure.
#   BP_LOCAL_KEEP_DAYS   default 7.
#   BP_REMOTE_KEEP_DAYS  default 30.
#   BP_DB_CONTAINER      optional container name instead of the compose db service (tests).
#   BP_STORAGE_BACKEND   file (default, matches compose) archives the Storage directory with the database.
#                        s3 means object bytes live in the external Storage backend and are not archived.
#   BP_STORAGE_DIR       Storage directory for the file backend (default deploy/selfhost/volumes/storage).
set -euo pipefail

BACKUP_DIR_SCRIPT="$(cd "$(dirname "$0")" && pwd)"
SELFHOST_DIR="$(cd "$BACKUP_DIR_SCRIPT/.." && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=../lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

BP_BACKUP_DIR="${BP_BACKUP_DIR:-/var/backups/brightpath}"
BP_LOCAL_KEEP_DAYS="${BP_LOCAL_KEEP_DAYS:-7}"
BP_REMOTE_KEEP_DAYS="${BP_REMOTE_KEEP_DAYS:-30}"
BP_REMOTES="${BP_REMOTES:-}"
BP_STORAGE_BACKEND="${BP_STORAGE_BACKEND:-file}"
BP_STORAGE_DIR="${BP_STORAGE_DIR:-$SELFHOST_DIR/volumes/storage}"

die() { log "backup failed: $*"; exit 1; }

# Offsite targets: at least two distinct rclone remotes, and at least one outside Cloudflare R2 (a local
# path is not offsite either). Reads rclone's config; prints no credentials.
check_remotes() {
  local remote name names="" count=0 offsite=0 listed conf kind provider endpoint
  listed="$(rclone listremotes)" || die "rclone listremotes failed"
  for remote in $BP_REMOTES; do
    name="${remote%%:*}"
    case " $names " in *" $name "*) continue ;; esac
    names="$names $name"
    count=$((count + 1))
    grep -qx "$name:" <<<"$listed" || die "BP_REMOTES names '$name', which is not defined in the rclone config"
    conf="$(rclone config show "$name")" || die "rclone config show failed for '$name'"
    kind="$(sed -n 's/^type = //p' <<<"$conf")"
    provider="$(sed -n 's/^provider = //p' <<<"$conf")"
    endpoint="$(sed -n 's/^endpoint = //p' <<<"$conf")"
    if [ "$kind" != "local" ] && [ "$provider" != "Cloudflare" ] && ! grep -q 'r2\.cloudflarestorage\.com' <<<"$endpoint"; then
      offsite=$((offsite + 1))
    fi
  done
  [ "$count" -ge 2 ] || die "BP_REMOTES must name at least two targets (got $count)"
  [ "$offsite" -ge 1 ] || die "BP_REMOTES must include at least one target outside Cloudflare R2 (a local path does not count)"
}

[ -n "${BP_BACKUP_KEY_FILE:-}" ] && [ -f "$BP_BACKUP_KEY_FILE" ] || die "BP_BACKUP_KEY_FILE is not set or not a file"
key_mode="$( (stat -c '%a' "$BP_BACKUP_KEY_FILE" 2>/dev/null) || stat -f '%Lp' "$BP_BACKUP_KEY_FILE")"
[ "$key_mode" = "600" ] || die "key file must be mode 600 (is $key_mode)"
command -v openssl >/dev/null 2>&1 || die "openssl not found"
case "$BP_STORAGE_BACKEND" in
  file) [ -d "$BP_STORAGE_DIR" ] && [ -r "$BP_STORAGE_DIR" ] || die "BP_STORAGE_DIR is not a readable directory" ;;
  s3) ;;
  *) die "BP_STORAGE_BACKEND must be file or s3" ;;
esac

if [ -z "$BP_REMOTES" ] && [ "${BP_ALLOW_LOCAL_ONLY:-0}" != "1" ]; then
  die "BP_REMOTES is empty: an offsite copy is required (set BP_ALLOW_LOCAL_ONLY=1 for tests only)"
fi
if [ -n "$BP_REMOTES" ]; then
  command -v rclone >/dev/null 2>&1 || die "rclone not found but BP_REMOTES is set"
  check_remotes
fi

# The database is reached by exec'ing into its container (lib-db.sh db_exec), never through a host name: the
# "db" service sits on the internal data network only, so a client pointed at db:5432 or a stale hosted
# DATABASE_URL fails with a name-resolution error (ENOTFOUND / "could not translate host name"). Resolve the
# container now, so a stopped or renamed service fails here with the command that fixes it, before any work.
db_container > /dev/null || die "no database container to dump from"

umask 077
mkdir -p "$BP_BACKUP_DIR"

# Stale scratch from crashed runs: temp files and work dirs older than a day. A work dir is removed only
# after its old files are gone and it is empty, so a concurrent run's fresh files are never touched.
find "$BP_BACKUP_DIR" -mindepth 1 -maxdepth 1 -name '.partial.*' -type f -mtime +1 -delete
find "$BP_BACKUP_DIR" -mindepth 1 -maxdepth 1 -name '.work.*' -type d -mtime +1 \
  -exec sh -c 'find "$1" -mindepth 1 -type f -mtime +1 -delete; if [ -z "$(ls -A "$1")" ]; then rmdir "$1"; fi' _ {} \;

work="$(mktemp -d "$BP_BACKUP_DIR/.work.XXXXXX")"
partial=""
snap_pid=""
snap_fd_open=0
snap_id=""

# Consistent snapshot. One psql session exports a snapshot and stays open. pg_dump imports that snapshot,
# and the row counts run in the same session before it ends, so the manifest describes exactly the rows in
# the dump even while writers commit. A count taken after the dump would also include later commits.
snapshot_open() { # sets snap_id; the session is ended by finish_snapshot or snapshot_close
  mkfifo "$work/snapshot.fifo"
  db_exec psql -X -q -A -t -F $'\t' -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 \
    < "$work/snapshot.fifo" > "$work/snapshot.out" 2> "$work/snapshot.err" &
  snap_pid=$!
  exec 3> "$work/snapshot.fifo"
  snap_fd_open=1
  ( printf 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;\nSELECT pg_export_snapshot();\n' >&3 ) 2>/dev/null \
    || die "could not start the snapshot session"
  for _ in $(seq 1 150); do
    snap_id="$(grep -E '^[0-9A-Fa-f]+-[0-9A-Fa-f]+-[0-9]+$' "$work/snapshot.out" 2>/dev/null | head -n 1 || true)"
    [ -n "$snap_id" ] && return 0
    sleep 0.2
  done
  die "snapshot export did not complete"
}

# Sends the count query inside the snapshot, ends the session and fails unless it exited cleanly.
# The manifest is the session output after the snapshot id line.
finish_snapshot() {
  ( printf '%s\n' "$counts_sql" >&3 ) 2>/dev/null || die "could not send the count query"
  exec 3>&-
  snap_fd_open=0
  wait "$snap_pid" || die "snapshot session failed: $(tr '\n' ' ' < "$work/snapshot.err")"
  snap_pid=""
  tail -n +2 "$work/snapshot.out" > "$work/manifest.tsv"
}

# Runs on every exit. An open session gets EOF, which rolls it back, and is then reaped.
snapshot_close() {
  if [ "$snap_fd_open" = 1 ]; then exec 3>&-; snap_fd_open=0; fi
  if [ -n "$snap_pid" ]; then wait "$snap_pid" 2>/dev/null || true; snap_pid=""; fi
}

counts_sql="SELECT table_name, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', table_name), false, true, '')))[1]::text::bigint FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;"

trap 'snapshot_close; rm -f "$work"/dump.custom "$work"/manifest.tsv "$work"/roles.sql "$work"/payload.tar "$work"/listing.txt "$work"/storage.tar "$work"/snapshot.fifo "$work"/snapshot.out "$work"/snapshot.err; if [ -d "$work" ] && [ -z "$(ls -A "$work")" ]; then rmdir "$work"; fi; [ -z "$partial" ] || rm -f "$partial" "$partial.sha256" "$partial.hmac"' EXIT

ts="$(date -u +%Y%m%dT%H%M%SZ)"
name="brightpath-$ts.tar.enc"
out="$BP_BACKUP_DIR/$name"

log "dumping database"
snapshot_open
db_exec pg_dump -U "$BP_DB_ADMIN" -d postgres --format=custom --no-owner --snapshot="$snap_id" > "$work/dump.custom"
[ -s "$work/dump.custom" ] || die "pg_dump produced an empty file"
# Cluster roles (no passwords): pg_dump never saves them, and restore into a fresh target needs the roles
# that migrations created. See restore_missing_roles in lib-db.sh.
db_exec pg_dumpall -U "$BP_DB_ADMIN" --roles-only --no-role-passwords < /dev/null > "$work/roles.sql" \
  || die "pg_dumpall --roles-only failed"
[ -s "$work/roles.sql" ] || die "pg_dumpall --roles-only produced an empty file"

# Row counts per public base table, for the restore drill's sanity check. Same snapshot as the dump.
log "counting rows"
finish_snapshot

# Local Storage objects (file backend) are outside the database. Without them a restored database points at
# bytes that no longer exist. The s3 backend keeps its bytes in the external Storage backend, which the
# operator must protect separately.
if [ "$BP_STORAGE_BACKEND" = file ]; then
  log "archiving Storage objects from $BP_STORAGE_DIR"
  tar -C "$BP_STORAGE_DIR" -cf "$work/storage.tar" . || die "could not archive $BP_STORAGE_DIR"
  tar -C "$work" -cf "$work/payload.tar" dump.custom manifest.tsv roles.sql storage.tar
else
  log "Storage backend is s3: object bytes are not in this archive"
  tar -C "$work" -cf "$work/payload.tar" dump.custom manifest.tsv roles.sql
fi
# Encrypt to a temp name in the same directory: restore-drill and restore only match brightpath-*.tar.enc,
# so a partial file is never picked up. PBKDF2 with 600k iterations; the passphrase stays in a file.
partial="$(mktemp "$BP_BACKUP_DIR/.partial.XXXXXX")"
openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass "file:$BP_BACKUP_KEY_FILE" \
  -in "$work/payload.tar" -out "$partial"
# Verify before publishing: the archive must decrypt and list both members.
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$BP_BACKUP_KEY_FILE" -in "$partial" \
  | tar -tf - > "$work/listing.txt" || die "archive does not decrypt"
grep -qx dump.custom "$work/listing.txt" || die "archive is missing dump.custom"
grep -qx manifest.tsv "$work/listing.txt" || die "archive is missing manifest.tsv"
grep -qx roles.sql "$work/listing.txt" || die "archive is missing roles.sql"
if [ "$BP_STORAGE_BACKEND" = file ]; then
  grep -qx storage.tar "$work/listing.txt" || die "archive is missing storage.tar"
fi
# Authentication sidecar (mandatory for restore, SEC-F22) bound to the final name, and the transport checksum.
# Publish the sidecars first and the archive last, so a visible archive always has both.
write_archive_mac "$partial" "$name" "$partial.hmac" || die "could not authenticate the archive"
(cd "$BP_BACKUP_DIR" && sha256_file "$(basename "$partial")") | awk -v n="$name" '{ print $1 "  " n }' > "$partial.sha256"
mv "$partial.hmac" "$out.hmac"
mv "$partial.sha256" "$out.sha256"
mv "$partial" "$out"
partial=""
log "wrote $out ($(wc -c < "$out" | tr -d ' ') bytes)"

if [ -n "$BP_REMOTES" ]; then
  for remote in $BP_REMOTES; do
    log "copying to remote ${remote%%:*}"
    rclone copyto "$out" "$remote/$name"
    rclone copyto "$out.hmac" "$remote/$name.hmac"
    rclone copyto "$out.sha256" "$remote/$name.sha256"
    rclone delete "$remote" --min-age "${BP_REMOTE_KEEP_DAYS}d" --include 'brightpath-*.tar.enc*'
  done
fi

find "$BP_BACKUP_DIR" -maxdepth 1 -name 'brightpath-*.tar.enc*' -mtime +"$BP_LOCAL_KEEP_DAYS" -exec rm -f {} +
log "backup ok: $name"
