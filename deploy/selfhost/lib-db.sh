#!/usr/bin/env bash
# Shared helper for deploy/selfhost scripts. Sourced, not executed.
#
# db_exec runs a command inside the database container, reading stdin:
#   - default: the running compose service "db" of the project defined by docker-compose.yml here;
#   - BP_DB_CONTAINER=<name>: a named container (used by the restore drill and tests).
#
# The database is reached by exec'ing into its container, never over the network. The "db" service is on the
# internal "data" network only, so a client that tried a hostname (db:5432, or a stale hosted DATABASE_URL
# such as db.<project>.supabase.co) fails with a name-resolution error (ENOTFOUND / "could not translate host
# name") instead of connecting: the nightly run must not depend on a host name, a published port or an
# external network. The container is resolved through `docker compose ps -q db` so a stopped or genuinely
# absent service fails with a message naming the fix, not with an opaque client error.
# Bash 3.2 compatible.

SELFHOST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Admin role for migrations, pg_dump and pg_restore. In the supabase/postgres image, supabase_admin is
# the superuser; postgres is not (it has BYPASSRLS, which the backend uses).
BP_DB_ADMIN="${BP_DB_ADMIN:-supabase_admin}"

# Prints the running database container: BP_DB_CONTAINER when set, otherwise the container of the compose
# service "db" in this directory. Refuses, with the command that fixes it, when there is none.
db_container() {
  local cid
  if [ -n "${BP_DB_CONTAINER:-}" ]; then
    printf '%s\n' "$BP_DB_CONTAINER"
    return 0
  fi
  command -v docker >/dev/null 2>&1 || { log "no database container: docker is not on PATH"; return 1; }
  if ! cid="$(cd "$SELFHOST_DIR" && docker compose ps -q db 2>/dev/null)"; then
    log "no database container: 'docker compose ps -q db' failed in $SELFHOST_DIR"
    return 1
  fi
  cid="${cid%%$'\n'*}"
  if [ -z "$cid" ]; then
    log "no database container: compose service db is not running in $SELFHOST_DIR (start it with: docker compose up -d db)"
    return 1
  fi
  printf '%s\n' "$cid"
}

db_exec() {
  local cid
  cid="$(db_container)" || return 1
  docker exec -i "$cid" "$@"
}

# Storage archives must preserve file-backend metadata (user.* extended attributes).
# Explicit BP_STORAGE_DIR retains the host-folder path used by existing drills.
# Otherwise resolve the actual service mount, including a stopped service at restore.
# BP_STORAGE_CONTAINER selects an isolated target in proofs; never guess a volume name.
storage_container() {
  if [ -n "${BP_STORAGE_CONTAINER:-}" ]; then
    printf '%s\n' "$BP_STORAGE_CONTAINER"
  else
    (cd "$SELFHOST_DIR" && docker compose ps --all --quiet storage)
  fi
}

storage_check() {
  local cid
  if [ -n "${BP_STORAGE_DIR:-}" ]; then
    [ -d "$BP_STORAGE_DIR" ] && [ -r "$BP_STORAGE_DIR" ] \
      || { log "BP_STORAGE_DIR is not a readable directory"; return 1; }
  else
    cid="$(storage_container)" || return 1
    [ -n "$cid" ] || { log "no Storage container: create the storage service before backup/restore"; return 1; }
    docker inspect --format '{{range .Mounts}}{{if eq .Destination "/var/lib/storage"}}{{.Type}}{{end}}{{end}}' "$cid" \
      | grep -Eq '^(bind|volume)$' || { log "Storage container has no data mount"; return 1; }
  fi
}

storage_tar() {
  local mode="$1" cid image access=ro
  if [ -n "${BP_STORAGE_DIR:-}" ]; then
    # GNU tar and macOS bsdtar both support --xattrs; no metadata-dropping fallback.
    if [ "$mode" = c ]; then
      tar --xattrs -C "$BP_STORAGE_DIR" -cf - .
    else
      tar --xattrs -C "$BP_STORAGE_DIR" -xf -
    fi
    return
  fi
  cid="$(storage_container)" || return 1
  [ -n "$cid" ] || { log "no Storage container for archive operation"; return 1; }
  # The already-pinned gateway image contains GNU tar (Storage's BusyBox tar does not
  # support xattrs). No new mutable image input and no network or credentials.
  image="$(awk '/^  api-gw:/{gateway=1; next} gateway && /^  [a-z]/{exit} gateway && /^    image: /{print $2; exit}' "$SELFHOST_DIR/docker-compose.yml")"
  [[ "$image" =~ ^envoyproxy/envoy:[^@]+@sha256:[0-9a-f]{64}$ ]] || return 1
  [ "$mode" != x ] || access=rw
  if [ "$mode" = c ]; then
    docker run --rm --name "bp-job-storage-archive-$$-$RANDOM" --network none --user 0 \
      --volumes-from "$cid:$access" --entrypoint tar "$image" \
      --xattrs --xattrs-include='user.*' -C /var/lib/storage -cf - .
  else
    docker run --rm -i --name "bp-job-storage-restore-$$-$RANDOM" --network none --user 0 \
      --volumes-from "$cid:$access" --entrypoint tar "$image" \
      --xattrs --xattrs-include='user.*' -C /var/lib/storage -xf -
  fi
}

# Waits until the database container answers a query, so a nightly run that starts while the stack is still
# booting (cron just after a reboot) waits for service order instead of failing the night's backup.
# BP_DB_WAIT_SECONDS, default 120, `0` to probe once and give up. Bash 3.2 compatible.
db_wait() {
  local budget="${BP_DB_WAIT_SECONDS:-120}" waited=0
  case "$budget" in *[!0-9]*) log "BP_DB_WAIT_SECONDS must be a whole number of seconds (got '$budget')"; return 1 ;; esac
  log "waiting for the database to answer (up to ${budget}s)"
  while ! db_exec psql -X -q -A -t -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 -c 'SELECT 1' \
    < /dev/null > /dev/null 2>&1; do
    if [ "$waited" -ge "$budget" ]; then
      log "the database did not answer within ${budget}s"
      return 1
    fi
    sleep 1
    waited=$((waited + 1))
  done
}

# Single-value query, no headers, unaligned. $1 = SQL.
db_scalar() {
  db_exec psql -X -A -t -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 -c "$1"
}

# Restores a custom-format dump ($1) into the database with --clean --if-exists. The pinned supabase/postgres
# image creates schema "extensions" and its extension functions at first boot. The dump's own
# "SCHEMA - extensions" entry then fails ("cannot drop schema extensions because other objects depend on it")
# and pg_restore exits non-zero although the rows restore. That one TOC entry is left out of the restore list;
# the schema already exists in the image. Every other entry is restored. The list file lives in the container
# and is removed afterwards.
restore_dump() {
  local dump="$1" toc_raw toc_file list_path="/tmp/bp-restore-$$.list" rc=0
  toc_raw="$(mktemp "${TMPDIR:-/tmp}/bp-restore-toc.XXXXXX")"
  toc_file="$toc_raw.list"
  if ! db_exec pg_restore -l < "$dump" > "$toc_raw"; then
    rm -f "$toc_raw"
    log "could not read the dump table of contents"
    return 1
  fi
  grep -v -E ' SCHEMA - extensions ' "$toc_raw" > "$toc_file" || true
  rm -f "$toc_raw"
  [ -s "$toc_file" ] || { rm -f "$toc_file"; log "dump table of contents is empty"; return 1; }
  if ! db_exec sh -c "cat > $list_path" < "$toc_file"; then
    rm -f "$toc_file"
    log "could not write the restore list into the database container"
    return 1
  fi
  rm -f "$toc_file"
  db_exec pg_restore -U "$BP_DB_ADMIN" -d postgres --clean --if-exists --no-owner -L "$list_path" < "$dump" || rc=$?
  db_exec rm -f "$list_path" || true
  return "$rc"
}

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2; }

# sha256sum where available (Linux), shasum on macOS.
sha256_file() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$@"; else shasum -a 256 "$@"; fi
}

# Archive authentication (encrypt-then-MAC, SEC-F22). The archive is AES-256-CBC ciphertext, which on its own proves
# nothing about who produced it; the offsite buckets are only semi-trusted. Every archive therefore carries a
# mandatory "<archive>.hmac" sidecar: HMAC-SHA256 over a version tag, the archive's file name and the ciphertext.
# The MAC key is derived from BP_BACKUP_KEY_FILE under its own domain label, so it is not the cipher key and is
# independent of the bucket credentials (rclone config). The name binding stops an older archive being renamed
# over a newer one. The key never reaches a command line: bash builds the padded key blocks with builtins and
# openssl reads only stdin (see generate-secrets.sh for the same construction).
BP_ARCHIVE_MAC_TAG="brightpath-backup-hmac-v1"

# Hex string -> raw bytes on stdout, using printf escapes only.
hex_to_bin() {
  local h="$1" i fmt=""
  for ((i = 0; i < ${#h}; i += 2)); do fmt="$fmt\\x${h:i:2}"; done
  printf '%b' "$fmt"
}

# Prints the hex HMAC-SHA256 of archive $1 under name $2. BP_BACKUP_KEY_FILE must be set.
archive_mac() {
  local file="$1" name="$2" key i kb hx ipad="" opad="" inner outer
  [ -n "${BP_BACKUP_KEY_FILE:-}" ] && [ -f "$BP_BACKUP_KEY_FILE" ] || return 1
  key="$({ printf '%s-key\n' "$BP_ARCHIVE_MAC_TAG"; cat "$BP_BACKUP_KEY_FILE"; } | openssl dgst -sha256 -r)" || return 1
  key="${key%% *}"
  [ "${#key}" -eq 64 ] || return 1
  for ((i = 0; i < 64; i++)); do
    if [ "$i" -lt 32 ]; then kb=$((16#${key:i*2:2})); else kb=0; fi
    printf -v hx '%02x' $((kb ^ 0x36)); ipad="$ipad\\x$hx"
    printf -v hx '%02x' $((kb ^ 0x5c)); opad="$opad\\x$hx"
  done
  inner="$({ printf '%b' "$ipad"; printf '%s\n%s\n' "$BP_ARCHIVE_MAC_TAG" "$name"; cat "$file"; } | openssl dgst -sha256 -r)" || return 1
  inner="${inner%% *}"
  [ "${#inner}" -eq 64 ] || return 1
  outer="$({ printf '%b' "$opad"; hex_to_bin "$inner"; } | openssl dgst -sha256 -r)" || return 1
  outer="${outer%% *}"
  [ "${#outer}" -eq 64 ] || return 1
  printf '%s\n' "$outer"
}

# Writes the MAC sidecar for archive $1 (published as $2) to file $3: "<hex>  <name>".
write_archive_mac() {
  local mac
  mac="$(archive_mac "$1" "$2")" || return 1
  printf '%s  %s\n' "$mac" "$2" > "$3"
}

# Succeeds only when "<archive>.hmac" exists, names this archive and matches its ciphertext. A missing, malformed
# or wrong sidecar is a refusal, never a warning: nothing is decrypted without it.
verify_archive_mac() {
  local archive="$1" name sidecar want got rest
  name="$(basename "$archive")"
  sidecar="$archive.hmac"
  [ -f "$sidecar" ] || { log "refusing: no authentication sidecar ($name.hmac); the archive is not decrypted"; return 1; }
  read -r want rest < "$sidecar" || true
  [[ "$want" =~ ^[0-9a-f]{64}$ ]] && [ "$rest" = "$name" ] \
    || { log "refusing: malformed authentication sidecar for $name"; return 1; }
  got="$(archive_mac "$archive" "$name")" || { log "refusing: could not compute the archive MAC"; return 1; }
  [ "$got" = "$want" ] || { log "refusing: authentication failed for $name (tampered, renamed or wrong key)"; return 1; }
}

# Verifies the mandatory MAC sidecar (and the transport checksum when present), then decrypts and extracts the
# payload: dump.custom, manifest.tsv and, when the archive carries local Storage objects, storage.tar.
# $1 = archive path, $2 = output directory, BP_BACKUP_KEY_FILE must be set.
# Creates the cluster roles a dump depends on but a fresh target lacks. pg_dump saves one database and
# never the roles, while migrations create their own (bp_release_evidence_writer and others); without
# them pg_restore fails on every GRANT/POLICY that names one. $1 is the archive's roles.sql, written by
# pg_dumpall --roles-only --no-role-passwords. From it this uses only CREATE ROLE, its ALTER ROLE ... WITH
# attributes, and GRANT <role> TO <member> memberships:
#   - a role is created only when the target lacks it; an existing role is never altered;
#   - a membership is replayed only into a role this restore created, so existing roles keep theirs;
#   - pg_* roles are skipped, and no password is restored (a LOGIN role needs its password set by the
#     operator);
#   - a role or member name that is not a plain identifier, or attributes outside plain attribute syntax,
#     stop the restore before any SQL is sent.
# One psql session: the temp table records which roles this restore created.
restore_missing_roles() {
  local roles_sql="$1" sql
  [ -s "$roles_sql" ] || { log "archive has no roles.sql: roles created by migrations must already exist"; return 0; }
  sql="$(awk '
    function plain(x) { return x ~ /^[a-z_][a-z0-9_]*$/ }
    /^CREATE ROLE / { n = substr($0, 13); sub(/;[[:space:]]*$/, "", n); order[++count] = n; next }
    /^ALTER ROLE [^ ]+ WITH [^;]*;$/ { attrs[$3] = substr($0, index($0, " WITH ") + 6); sub(/;$/, "", attrs[$3]); next }
    /^GRANT [^ ]+ TO [^ ;]+/ {
      line = $0; sub(/ GRANTED BY [^ ;]+/, "", line); sub(/;[[:space:]]*$/, "", line)
      g = $2; m = $4; sub(/;$/, "", m)
      opts = ""
      if (index(line, " WITH ") > 0) opts = substr(line, index(line, " WITH "))
      if (opts !~ /^( WITH [A-Z ,]+)?$/) { print "BAD membership options " g " " m; exit 1 }
      grant[++grants] = g; member[grants] = m; options[grants] = opts
      next
    }
    END {
      print "CREATE TEMP TABLE bp_created_roles (r name PRIMARY KEY);"
      for (i = 1; i <= count; i++) {
        n = order[i]
        if (!plain(n)) { print "BAD " n; exit 1 }
        if (n ~ /^pg_/) continue
        a = (n in attrs ? attrs[n] : "NOLOGIN")
        if (a !~ /^[A-Za-z0-9 .:+-]+$/) { print "BAD attributes " n; exit 1 }
        printf "DO $bp$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '\''%s'\'') THEN CREATE ROLE %s; ALTER ROLE %s WITH %s; INSERT INTO bp_created_roles VALUES ('\''%s'\''); END IF; END $bp$;\n", n, n, n, a, n
      }
      for (i = 1; i <= grants; i++) {
        g = grant[i]; m = member[i]
        if (g ~ /^pg_/) continue
        if (!plain(g) || !plain(m)) { print "BAD membership " g " " m; exit 1 }
        printf "DO $bp$ BEGIN IF EXISTS (SELECT 1 FROM bp_created_roles WHERE r = '\''%s'\'') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '\''%s'\'') THEN GRANT %s TO %s%s; END IF; END $bp$;\n", g, m, g, m, options[i]
      }
    }' "$roles_sql")" || { log "roles.sql names a role, member or attribute outside plain syntax; refusing to restore"; return 1; }
  printf '%s\n' "$sql" | db_exec psql -X -q -U "$BP_DB_ADMIN" -d postgres -v ON_ERROR_STOP=1 >/dev/null \
    || { log "could not create the roles the dump needs"; return 1; }
}

unpack_archive() {
  local archive="$1" outdir="$2"
  verify_archive_mac "$archive" || return 1
  if [ -f "$archive.sha256" ]; then
    (cd "$(dirname "$archive")" && sha256_file -c "$(basename "$archive.sha256")" >/dev/null) \
      || { log "checksum mismatch: $(basename "$archive")"; return 1; }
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
