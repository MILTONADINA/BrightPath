#!/usr/bin/env bash
# Shared helper for deploy/selfhost scripts. Sourced, not executed.
#
# db_exec runs a command inside the database container, reading stdin:
#   - default: the compose service "db" in this directory's project;
#   - BP_DB_CONTAINER=<name>: a named container (used by the restore drill and tests).
# Bash 3.2 compatible.

SELFHOST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Admin role for migrations, pg_dump and pg_restore. In the supabase/postgres image, supabase_admin is
# the superuser; postgres is not (it has BYPASSRLS, which the backend uses).
BP_DB_ADMIN="${BP_DB_ADMIN:-supabase_admin}"

db_exec() {
  if [ -n "${BP_DB_CONTAINER:-}" ]; then
    docker exec -i "$BP_DB_CONTAINER" "$@"
  else
    (cd "$SELFHOST_DIR" && docker compose exec -T db "$@")
  fi
}

# Single-value query, no headers, unaligned. $1 = SQL.
db_scalar() {
  db_exec psql -X -A -t -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 -c "$1"
}

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2; }

# sha256sum where available (Linux), shasum on macOS.
sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$@"; else shasum -a 256 "$@"; fi
}

# Verifies the sidecar checksum, then decrypts and extracts the payload: dump.custom, manifest.tsv and, when the
# archive carries local Storage objects, storage.tar.
# $1 = archive path, $2 = output directory, BP_BACKUP_KEY_FILE must be set.
unpack_archive() {
  local archive="$1" outdir="$2"
  if [ -f "$archive.sha256" ]; then
    (cd "$(dirname "$archive")" && sha256_file -c "$(basename "$archive.sha256")" >/dev/null) \
      || { log "checksum mismatch: $(basename "$archive")"; return 1; }
  else
    log "warning: no checksum sidecar for $(basename "$archive")"
  fi
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$BP_BACKUP_KEY_FILE" -in "$archive" \
    | tar -C "$outdir" -xf -
}

# Compares row counts in the manifest (table<TAB>count) with the database.
# Prints one line per table and returns non-zero on any mismatch or on an empty manifest.
verify_counts() {
  local manifest="$1" sql="" table expected actual mismatches=0 checked=0
  while IFS=$'\t' read -r table expected; do
    [ -n "$table" ] || continue
    if [[ ! "$table" =~ ^[a-z_][a-z0-9_]*$ ]]; then
      log "refusing: unexpected table name in manifest"
      return 1
    fi
    [ -z "$sql" ] || sql="$sql UNION ALL "
    sql="$sql SELECT '$table', count(*) FROM public.\"$table\""
    checked=$((checked + 1))
  done < "$manifest"
  [ "$checked" -gt 0 ] || { log "manifest lists no tables"; return 1; }

  local actual_file
  actual_file="$(mktemp "${TMPDIR:-/tmp}/bp-counts.XXXXXX")"
  if ! db_exec psql -X -A -t -F $'\t' -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 -c "$sql" > "$actual_file"; then
    log "count query failed"
    rm -f "$actual_file"
    return 1
  fi
  while IFS=$'\t' read -r table expected; do
    [ -n "$table" ] || continue
    actual="$(awk -F'\t' -v t="$table" '$1 == t { print $2 }' "$actual_file")"
    if [ "$actual" != "$expected" ]; then
      log "row count mismatch: $table expected=$expected actual=${actual:-missing}"
      mismatches=$((mismatches + 1))
    else
      log "ok: $table rows=$actual"
    fi
  done < "$manifest"
  rm -f "$actual_file"
  [ "$mismatches" -eq 0 ]
}
