#!/usr/bin/env bash
# Regression checks for the self-hosted stack (review round 2 of PR #363).
#   tests/regression.sh [binding|hardening|portal|network|all|<test_function_name>]
#
# Needs bash, git, openssl, python3 and docker. Caddy runs in the pinned image with --network none,
# except the portal set, which runs Caddy and a stub upstream on a throwaway --internal Docker network
# (no route outside the host).
# Uses throwaway data under a mktemp directory, stubs rclone/docker for the backup script, and never
# starts the Supabase stack, touches live services or reads a real .env file.
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
SELFHOST_DIR="$(cd "$TESTS_DIR/.." && pwd)"
REPO_ROOT="$(cd "$SELFHOST_DIR/../.." && pwd)"
EXAMPLE_ENV="$SELFHOST_DIR/.env.example"
CADDY_IMAGE="caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d"
REAL_OPENSSL="$(command -v openssl)"
SELECTION="${1:-all}"

# Sibling containers (the Caddy probe) bind-mount files from $WORK through the host
# Docker socket. On the bp-local runner only the job directory is shared with the
# host, and RUNNER_TEMP lives inside it; /tmp does not, so prefer RUNNER_TEMP.
WORK="$(mktemp -d "${RUNNER_TEMP:-${TMPDIR:-/tmp}}/bp-selfhost-regression.XXXXXX")" || exit 1
cleanup() { find "$WORK" -depth -delete; }
trap cleanup EXIT

BINDING_TESTS="test_b1_access_log_drops_query test_b1_runtime_log_has_no_token test_b1_runtime_headers_have_no_token test_b2_filled_templates_ignored test_b3_postgrest_not_public test_b4_offsite_targets_enforced test_b5_images_pinned test_sec062_provider_prefix_case test_provider_public_surface"
NETWORK_TESTS="test_network_posture"
HARDENING_TESTS="test_l1_failed_encryption_publishes_nothing test_l1_success_publishes_verified_archive test_l2_signup_disabled_by_default test_l3_db_isolated_from_edge test_l4_secrets_not_on_argv test_drill_removal_failure_surfaces test_restore_skips_image_extensions_schema test_cleanup_rmdir_guarded test_caddy_postgrest_comment_matches_gap test_static_shell test_gotrue_issuer_matches_backend test_storage_bytes_round_trip test_snapshot_failure_publishes_nothing test_manifest_matches_dump_snapshot test_crontab_example_contract test_synthetic_seed_contract test_p7_fixtures_idempotent test_envoy_query_apikey_linear test_nightly_keeps_newest_seven test_nightly_failure_is_loud_and_prunes_nothing test_nightly_rejects_bad_keep test_nightly_retention_outlives_age_prune test_nightly_crontab_example test_backup_reaches_db_without_a_host_name test_backup_drill_round_trip test_backup_drill_detects_row_mismatch test_backup_drill_ignores_foreign_containers test_backup_drill_signal_removes_own_containers test_sec_f22_mac_matches_reference test_sec_f22_tampered_archive_refused test_sec_f22_missing_or_renamed_mac_refused test_sec_f22_restore_refuses_before_database test_dec_settings_staging_gotrue_limiter test_backend_required_env_provisioned test_data013_restore_creates_only_missing_roles test_data013_restore_refuses_odd_role_name test_data013_restore_refuses_odd_attributes"
PORTAL_TESTS="test_portal_csp_rollout_contract test_portal_dist_mount_read_only test_portal_index_no_cache test_portal_spa_fallback test_portal_api_routes_to_backend test_portal_headers_present test_portal_hashed_assets_immutable test_portal_csp_same_origin_only test_sec_f12_gotrue_rate_limit_keyed test_sec_f12_auth_requires_client_ip"

# ---- helpers -------------------------------------------------------------

test_sec062_provider_prefix_case() {
  # Extend the gate [71] Caddy regression harness without starting Docker.
  node --test --test-concurrency=3 "$REPO_ROOT/scripts/selfhost-proxy-case.test.mjs"
}

test_provider_public_surface() {
  # SEC-088/058/060/063: isolated real provider; both public Caddy tables.
  (cd "$REPO_ROOT" && node --test --test-concurrency=1 scripts/selfhost-proxy-surface.test.mjs)
}

test_network_posture() {
  # Render every checked-in selfhost model with all optional profiles, without
  # interpolation, env_file reads or starting containers. Includes hostile fixtures.
  python3 -B "$REPO_ROOT/scripts/security-build-posture.py" --network --selftest
}

caddy_adapt() { # $1 = Caddyfile path; adapted JSON on stdout
  docker run --rm --network none --platform linux/arm64 \
    -v "$1:/etc/caddy/Caddyfile:ro" "$CADDY_IMAGE" \
    caddy adapt --config /etc/caddy/Caddyfile --adapter caddyfile
}

compose_json() { # resolved compose model as JSON on stdout
  docker compose -f "$SELFHOST_DIR/docker-compose.yml" --env-file "$EXAMPLE_ENV" config --format json 2>/dev/null
}

write_stubs() { # fake rclone, docker and openssl-wrapper for the backup script; test data only
  mkdir -p "$WORK/bin"
  cat > "$WORK/bin/rclone" <<'SH'
#!/usr/bin/env bash
# Test stub: the rclone subcommands the backup script uses. STUB_RCLONE_CONF holds test data only.
case "${1:-}" in
  listremotes) sed -n 's/^\[\(.*\)\]$/\1:/p' "$STUB_RCLONE_CONF" ;;
  config) awk -v s="${3:-}" '$0 == "[" s "]" { p = 1; print; next } /^\[/ { p = 0 } p' "$STUB_RCLONE_CONF" ;;
  copyto|delete) exit 0 ;;
  *) echo "rclone stub: unexpected: $*" >&2; exit 3 ;;
esac
SH
  cat > "$WORK/bin/docker" <<'SH'
#!/usr/bin/env bash
# Test stub for `docker exec -i <container> <cmd>` (lib-db.sh). Emits fake dump output only.
# `docker compose ps -q db` prints nothing: this stub runs with no compose database container, which is how
# test_db_exec_names_missing_container checks the refusal. Any other compose call is unexpected.
[ "${1:-}" = compose ] && exit 0
[ "${1:-}" = exec ] || { echo "docker stub: unexpected $*" >&2; exit 3; }
shift
[ "${1:-}" = -i ] && shift
shift
case "${1:-}" in
  pg_dump) cat >/dev/null; [ "${STUB_PGDUMP_FAIL:-0}" = 1 ] && exit 1; echo "FAKE-PG-DUMP" ;;
  pg_dumpall) cat >/dev/null; printf 'CREATE ROLE stub_role;\nALTER ROLE stub_role WITH NOLOGIN;\n' ;;
  psql)
    # Snapshot session: answers the export line at once, then the count line; ends at EOF.
    [ "${STUB_PSQL_FAIL:-0}" = 1 ] && { cat >/dev/null; exit 1; }
    while IFS= read -r line; do
      case "$line" in
        *pg_export_snapshot*) echo "00000003-0000001B-1" ;;
        *count*) printf 'alpha\t2\nbeta\t0\n' ;;
      esac
    done ;;
  *) echo "docker stub: unexpected command ${1:-}" >&2; exit 3 ;;
esac
SH
  cat > "$WORK/bin/openssl" <<'SH'
#!/usr/bin/env bash
# Test wrapper: with STUB_ENC_FAIL=1, `openssl enc` leaves a partial output file and fails.
if [ "${STUB_ENC_FAIL:-0}" = 1 ] && [ "${1:-}" = enc ]; then
  out=""; prev=""
  for a in "$@"; do [ "$prev" = -out ] && out="$a"; prev="$a"; done
  printf 'PARTIAL' > "$out"
  exit 1
fi
exec "$STUB_REAL_OPENSSL" "$@"
SH
  cat > "$WORK/rclone.test.conf" <<'CONF'
[r2]
type = s3
provider = Cloudflare
endpoint = https://test-account.r2.cloudflarestorage.com

[r2b]
type = s3
provider = Cloudflare
endpoint = https://test-account.r2.cloudflarestorage.com

[oracle]
type = s3
provider = Other
endpoint = https://test-namespace.compat.objectstorage.test.example
CONF
  chmod +x "$WORK/bin/rclone" "$WORK/bin/docker" "$WORK/bin/openssl"
  printf 'test-only-passphrase\n' > "$WORK/backup.key"
  chmod 600 "$WORK/backup.key"
  mkdir -p "$WORK/backups" "$WORK/storage"
  printf 'stub-object\n' > "$WORK/storage/stub.obj"
}

backup_run() { # $1 = BP_REMOTES, $2 = BP_ALLOW_LOCAL_ONLY; runs the script with a clean environment
  env -i PATH="$WORK/bin:/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" \
    STUB_RCLONE_CONF="$WORK/rclone.test.conf" STUB_REAL_OPENSSL="$REAL_OPENSSL" \
    STUB_PGDUMP_FAIL="${STUB_PGDUMP_FAIL:-0}" STUB_PSQL_FAIL="${STUB_PSQL_FAIL:-0}" \
    STUB_ENC_FAIL="${STUB_ENC_FAIL:-0}" \
    BP_BACKUP_KEY_FILE="$WORK/backup.key" BP_BACKUP_DIR="$WORK/backups" BP_DB_CONTAINER=test-db \
    BP_STORAGE_DIR="$WORK/storage" BP_NIGHTLY_KEEP="${BP_NIGHTLY_KEEP:-}" \
    BP_REMOTES="$1" BP_ALLOW_LOCAL_ONLY="$2" \
    bash "${BACKUP_SCRIPT:-$SELFHOST_DIR/backup/pg-dump-hourly.sh}"
}

expect_refusal() { # $1 = BP_REMOTES, $2 = required message fragment
  local out="$WORK/refusal.out"
  if backup_run "$1" 0 >"$out" 2>&1; then
    echo "accepted BP_REMOTES='$1'" >&2
    return 1
  fi
  if ! grep -q "$2" "$out"; then
    echo "missing '$2' for BP_REMOTES='$1':" >&2
    cat "$out" >&2
    return 1
  fi
  if grep -q 'dumping database' "$out"; then
    echo "reached pg_dump for BP_REMOTES='$1'" >&2
    return 1
  fi
}

# ---- binding: B1-B5 ------------------------------------------------------

test_b1_access_log_drops_query() {
  caddy_adapt "$SELFHOST_DIR/Caddyfile" > "$WORK/caddy.json"
  python3 - "$WORK/caddy.json" <<'PY'
import json, re, sys
cfg = json.load(open(sys.argv[1]))
loggers = {k: v for k, v in cfg["logging"]["logs"].items() if "encoder" in v}
assert "default" in loggers and "log0" in loggers, sorted(loggers)
for name, lg in loggers.items():  # error entries reach the default logger, access entries log0
    fields = lg["encoder"]["fields"]
    for header in ("request>headers>Authorization", "request>headers>Proxy-Authorization", "request>headers>Cookie", "request>headers>Apikey", "request>headers>X-Api-Key", "request>headers>Referer", "resp_headers>Set-Cookie", "resp_headers>Location"):
        assert fields.get(header, {}).get("filter") == "delete", (name, header)
    f = fields.get("request>uri")
    assert f and f["filter"] == "regexp", (name, fields)
    out = re.sub(f["regexp"], f.get("replace", ""), "/auth/v1/verify?token=SECRET&type=signup")
    assert out == "/auth/v1/verify", (name, out)
PY
}

test_b1_runtime_log_has_no_token() {
  PROBE_CID="$(docker run -d --network none --platform linux/arm64 \
    -v "$SELFHOST_DIR/Caddyfile:/etc/caddy/Caddyfile:ro" "$CADDY_IMAGE")"
  # Stop and remove the container this test started, by ID, whatever happens below.
  trap 'docker stop "$PROBE_CID" >/dev/null 2>&1; docker rm "$PROBE_CID" >/dev/null 2>&1' EXIT
  sleep 3
  # The upstream is absent, so the request fails with 502; the access log line is what matters.
  docker exec "$PROBE_CID" wget -qO- -T 5 \
    "http://127.0.0.1:8080/auth/v1/verify?token=PROBE-SECRET-TOKEN&type=signup" >/dev/null 2>&1 || true
  sleep 1
  docker logs "$PROBE_CID" > "$WORK/probe.log" 2>&1
  grep -q '"uri":"/auth/v1/verify"' "$WORK/probe.log"
  if grep -q 'PROBE-SECRET-TOKEN' "$WORK/probe.log"; then
    echo "token reached the access log" >&2
    return 1
  fi
}

test_b1_runtime_headers_have_no_token() {
  # Test-only copy of the production Caddyfile plus a probe site on :8081 that answers with tokens in
  # Location and Set-Cookie. The request carries tokens in Referer and Proxy-Authorization.
  cp "$SELFHOST_DIR/Caddyfile" "$WORK/Caddyfile.probe"
  cat >> "$WORK/Caddyfile.probe" <<'CADDY'

:8081 {
	header Location "https://app.example/cb#access_token=PROBE-LOC-TOKEN&type=recovery"
	header Set-Cookie "sb-session=PROBE-COOKIE-TOKEN; Path=/"
	respond 302
	log {
		output stdout
		import log_redaction
	}
}
CADDY
  PROBE_CID="$(docker run -d --network none --platform linux/arm64 \
    -v "$WORK/Caddyfile.probe:/etc/caddy/Caddyfile:ro" "$CADDY_IMAGE")"
  trap 'docker stop "$PROBE_CID" >/dev/null 2>&1; docker rm "$PROBE_CID" >/dev/null 2>&1' EXIT
  sleep 3
  # The redirect target is unresolvable without network, so wget exits non-zero; the log line is what matters.
  docker exec "$PROBE_CID" wget -O /dev/null -T 5 \
    --header 'Referer: https://app.example/x#access_token=PROBE-REF-TOKEN' \
    --header 'Proxy-Authorization: Basic PROBE-PROXY-TOKEN' \
    --header 'X-Api-Key: PROBE-APIKEY-TOKEN' \
    "http://127.0.0.1:8081/auth/v1/verify" >/dev/null 2>&1 || true
  sleep 1
  docker logs "$PROBE_CID" > "$WORK/probe-headers.log" 2>&1
  grep -q '"uri":"/auth/v1/verify"' "$WORK/probe-headers.log"
  for secret in PROBE-REF-TOKEN PROBE-PROXY-TOKEN PROBE-APIKEY-TOKEN PROBE-LOC-TOKEN PROBE-COOKIE-TOKEN; do
    if grep -q "$secret" "$WORK/probe-headers.log"; then
      echo "$secret reached the access log" >&2
      return 1
    fi
  done
}

test_b2_filled_templates_ignored() {
  git -C "$REPO_ROOT" check-ignore -q --no-index deploy/selfhost/backup/walg.env
  git -C "$REPO_ROOT" check-ignore -q --no-index deploy/selfhost/backup/rclone.conf
}

test_b3_postgrest_not_public() {
  caddy_adapt "$SELFHOST_DIR/Caddyfile" > "$WORK/caddy-b3.json"
  if grep -q '/rest/v1' "$WORK/caddy-b3.json"; then
    echo "Caddy still routes /rest/v1 on the public origin" >&2
    return 1
  fi
  compose_json > "$WORK/compose.json"
  python3 - "$WORK/compose.json" <<'PY'
import json, sys
svc = json.load(open(sys.argv[1]))["services"]
assert not svc["rest"].get("ports"), "rest publishes host ports"
PY
}

test_b4_offsite_targets_enforced() {
  write_stubs
  expect_refusal "r2:one" "at least two"
  expect_refusal "r2:one r2b:two" "outside Cloudflare"
  expect_refusal "r2:one ghost:two" "not defined"
  # Two targets with one outside Cloudflare must pass validation and reach pg_dump (stubbed to fail here).
  STUB_PGDUMP_FAIL=1 backup_run "r2:one oracle:two" 0 > "$WORK/b4-pass.out" 2>&1 || true
  grep -q 'dumping database' "$WORK/b4-pass.out"
  if grep -q 'BP_REMOTES' "$WORK/b4-pass.out"; then
    echo "valid targets refused:" >&2
    cat "$WORK/b4-pass.out" >&2
    return 1
  fi
}

test_b5_images_pinned() {
  compose_json > "$WORK/compose.json"
  python3 - "$WORK/compose.json" <<'PY'
import json, re, sys
svc = json.load(open(sys.argv[1]))["services"]
exact = re.compile(r":v?\d+(\.\d+)+(-[a-z]+)?@sha256:[0-9a-f]{64}$")
for name, s in sorted(svc.items()):
    if "build" in s:  # built from backend/, no registry tag to pin
        continue
    assert exact.search(s["image"]), f"{name}: floating or missing tag: {s['image']}"
assert svc["caddy"]["image"] == "caddy:2.10.2-alpine@sha256:4c6e91c6ed0e2fa03efd5b44747b625fec79bc9cd06ac5235a779726618e530d", svc["caddy"]["image"]
PY
  node --test --test-concurrency=3 "$TESTS_DIR/image-pins.test.mjs" >/dev/null
}

# ---- hardening: L1-L4 ----------------------------------------------------

test_l1_failed_encryption_publishes_nothing() {
  write_stubs
  if STUB_ENC_FAIL=1 backup_run "" 1 > "$WORK/l1a.out" 2>&1; then
    echo "backup succeeded although encryption failed" >&2
    return 1
  fi
  set -- "$WORK/backups"/brightpath-*
  if [ -e "$1" ]; then
    echo "partial archive is visible to restore-drill: $1" >&2
    return 1
  fi
  set -- "$WORK/backups"/.partial.*
  if [ -e "$1" ]; then
    echo "temp file left behind after failure: $1" >&2
    return 1
  fi
}

# INV-DATA-013: restore creates each missing role guarded by IF NOT EXISTS, never alters an existing one,
# skips pg_* roles, takes attributes only from ALTER ROLE ... WITH, restores no password, and refuses a role
# name that is not a plain identifier. Fake docker only: it records the SQL psql receives.
roles_stub() { # $1 = bin dir
  mkdir -p "$1"
  cat > "$1/docker" <<'SH'
#!/usr/bin/env bash
# Test stub for restore_missing_roles (lib-db.sh). STUB_SQL_OUT receives the SQL sent to psql.
[ "${1:-}" = exec ] || { echo "roles stub: unexpected $*" >&2; exit 3; }
shift
[ "${1:-}" = -i ] && shift
shift
case "${1:-}" in
  psql) cat > "$STUB_SQL_OUT"; exit 0 ;;
  *) echo "roles stub: unexpected ${1:-}" >&2; exit 3 ;;
esac
SH
  chmod +x "$1/docker"
}

roles_restore() { # $1 = roles.sql, $2 = SQL capture file
  env -i PATH="$WORK/roles-bin:/usr/bin:/bin" HOME="$WORK" TMPDIR="$WORK" BP_DB_CONTAINER=test-db \
    STUB_SQL_OUT="$2" \
    bash -c ". '$SELFHOST_DIR/lib-db.sh' && restore_missing_roles '$1'" > "$WORK/roles.out" 2>&1
}

test_data013_restore_creates_only_missing_roles() {
  local sql="$WORK/roles-applied.sql"
  roles_stub "$WORK/roles-bin"
  printf '%s\n' 'CREATE ROLE bp_writer;' 'ALTER ROLE bp_writer WITH NOLOGIN NOINHERIT NOBYPASSRLS;' \
    'CREATE ROLE pg_custom;' 'CREATE ROLE bare_role;' \
    'ALTER ROLE bp_writer SET search_path TO public;' \
    'GRANT bp_writer TO authenticated WITH INHERIT TRUE GRANTED BY supabase_admin;' \
    'GRANT pg_monitor TO postgres WITH ADMIN OPTION, INHERIT TRUE GRANTED BY supabase_admin;' > "$WORK/roles.sql"
  roles_restore "$WORK/roles.sql" "$sql" || { cat "$WORK/roles.out" >&2; return 1; }
  grep -q "WHERE rolname = 'bp_writer') THEN CREATE ROLE bp_writer; ALTER ROLE bp_writer WITH NOLOGIN NOINHERIT NOBYPASSRLS; INSERT INTO bp_created_roles VALUES ('bp_writer'); END IF" "$sql" \
    || { echo "bp_writer not created with its attributes: $(cat "$sql")" >&2; return 1; }
  grep -q "WHERE rolname = 'bare_role') THEN CREATE ROLE bare_role; ALTER ROLE bare_role WITH NOLOGIN; INSERT INTO bp_created_roles VALUES ('bare_role'); END IF" "$sql" \
    || { echo "bare_role not created NOLOGIN" >&2; return 1; }
  if grep -q pg_custom "$sql"; then echo "pg_* role was recreated" >&2; return 1; fi
  if grep -qi 'search_path\|PASSWORD' "$sql"; then echo "role settings or a password leaked into restore" >&2; return 1; fi
  [ "$(grep -c 'IF NOT EXISTS' "$sql")" = 2 ] || { echo "every CREATE ROLE must be guarded" >&2; return 1; }
  # A membership is replayed only into a role this restore created, keeps its options, drops GRANTED BY.
  grep -q "IF EXISTS (SELECT 1 FROM bp_created_roles WHERE r = 'bp_writer') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN GRANT bp_writer TO authenticated WITH INHERIT TRUE; END IF" "$sql" \
    || { echo "membership into a created role was not replayed: $(cat "$sql")" >&2; return 1; }
  if grep -q 'pg_monitor\|GRANTED BY' "$sql"; then echo "pg_* membership or GRANTED BY reached restore" >&2; return 1; fi
}

test_data013_restore_refuses_odd_attributes() {
  local sql="$WORK/roles-attr-applied.sql"
  roles_stub "$WORK/roles-bin"
  printf '%s\n' 'CREATE ROLE bp_writer;' "ALTER ROLE bp_writer WITH NOLOGIN \$bp\$ END \$bp\$;" > "$WORK/roles-attr.sql"
  if roles_restore "$WORK/roles-attr.sql" "$sql"; then echo "odd attributes were accepted" >&2; return 1; fi
  [ ! -e "$sql" ] || { echo "SQL reached psql for odd attributes" >&2; return 1; }
}

test_data013_restore_refuses_odd_role_name() {
  local sql="$WORK/roles-odd-applied.sql"
  roles_stub "$WORK/roles-bin"
  printf '%s\n' 'CREATE ROLE "Evil; DROP";' > "$WORK/roles-odd.sql"
  if roles_restore "$WORK/roles-odd.sql" "$sql"; then echo "odd role name was accepted" >&2; return 1; fi
  [ ! -e "$sql" ] || { echo "SQL reached psql for an odd role name" >&2; return 1; }
}

test_l1_success_publishes_verified_archive() {
  write_stubs
  # Stale leftovers (older than a day) must be pruned; a fresh work dir must be kept.
  mkdir -p "$WORK/backups/.work.STALE"
  printf 'old' > "$WORK/backups/.work.STALE/dump.custom"
  printf 'old' > "$WORK/backups/.partial.STALE"
  touch -t 202601010000 "$WORK/backups/.work.STALE/dump.custom" "$WORK/backups/.partial.STALE"
  touch -t 202601010000 "$WORK/backups/.work.STALE"
  mkdir -p "$WORK/backups/.work.FRESH"
  backup_run "" 1 > "$WORK/l1b.out" 2>&1
  set -- "$WORK/backups"/brightpath-*.tar.enc
  [ -e "$1" ]
  archive="$1"
  [ -e "$archive.sha256" ]
  (cd "$WORK/backups" && shasum -a 256 -c "$(basename "$archive").sha256") >/dev/null
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass "file:$WORK/backup.key" -in "$archive" \
    | tar -tf - > "$WORK/list.txt"
  grep -qx dump.custom "$WORK/list.txt"
  grep -qx manifest.tsv "$WORK/list.txt"
  grep -qx roles.sql "$WORK/list.txt" # INV-DATA-013: restore into a fresh database needs the roles
  [ ! -e "$WORK/backups/.partial.STALE" ]
  [ ! -e "$WORK/backups/.work.STALE" ]
  [ -d "$WORK/backups/.work.FRESH" ]
}

test_l2_signup_disabled_by_default() {
  grep -qx 'DISABLE_SIGNUP=true' "$EXAMPLE_ENV"
  # The compose default must fail closed too: resolve the model with DISABLE_SIGNUP unset and no env file.
  env -u DISABLE_SIGNUP docker compose -f "$SELFHOST_DIR/docker-compose.yml" --env-file /dev/null config --format json \
    > "$WORK/compose-nosignup.json" 2>/dev/null
  python3 - "$WORK/compose-nosignup.json" <<'PY'
import json, sys
env = json.load(open(sys.argv[1]))["services"]["auth"]["environment"]
assert env.get("GOTRUE_DISABLE_SIGNUP") == "true", ("compose default allows sign-up", env.get("GOTRUE_DISABLE_SIGNUP"))
PY
}

test_l3_db_isolated_from_edge() {
  compose_json > "$WORK/compose.json"
  python3 - "$WORK/compose.json" <<'PY'
import json, sys
model = json.load(open(sys.argv[1]))
svc, nets = model["services"], model["networks"]
def joined(name):
    return set((svc[name].get("networks") or {}).keys())
db_nets = joined("db")
assert db_nets, "db has no network"
for name in ("caddy", "cloudflared"):
    shared = db_nets & joined(name)
    assert not shared, f"{name} shares a network with db: {sorted(shared)}"
for net in db_nets:
    assert nets[net].get("internal") is True, f"db network {net} is not internal"
PY
}

test_l4_secrets_not_on_argv() {
  mkdir -p "$WORK/gen" "$WORK/gen-bin"
  cp "$SELFHOST_DIR/generate-secrets.sh" "$SELFHOST_DIR/.env.example" "$WORK/gen/"
  cat > "$WORK/gen-bin/openssl" <<'SH'
#!/usr/bin/env bash
# Test wrapper: records every argv so the test can prove no secret was passed on a command line.
printf '%s\n' "$*" >> "$STUB_ARGV_LOG"
exec "$STUB_REAL_OPENSSL" "$@"
SH
  chmod +x "$WORK/gen-bin/openssl"
  : > "$WORK/argv.log"
  env PATH="$WORK/gen-bin:$PATH" STUB_REAL_OPENSSL="$REAL_OPENSSL" STUB_ARGV_LOG="$WORK/argv.log" \
    bash "$WORK/gen/generate-secrets.sh" "$WORK/gen/.env" > "$WORK/gen.out" 2>&1
  secret="$(sed -n 's/^JWT_SECRET=//p' "$WORK/gen/.env")"
  [ -n "$secret" ]
  if grep -qF "$secret" "$WORK/argv.log"; then
    echo "JWT_SECRET appeared in an openssl command line" >&2
    return 1
  fi
  # The generated JWTs must verify against the generated JWT_SECRET (checked here with Python's hmac).
  python3 - "$WORK/gen/.env" <<'PY'
import base64, hashlib, hmac, json, sys
vals = dict(l.rstrip("\n").split("=", 1) for l in open(sys.argv[1]) if "=" in l and not l.startswith("#"))
secret = vals["JWT_SECRET"].encode()
for key, role in (("ANON_KEY", "anon"), ("SERVICE_ROLE_KEY", "service_role")):
    h, p, s = vals[key].split(".")
    pad = lambda x: x + "=" * (-len(x) % 4)
    want = base64.urlsafe_b64encode(hmac.new(secret, f"{h}.{p}".encode(), hashlib.sha256).digest()).rstrip(b"=").decode()
    assert want == s, f"{key}: signature does not verify"
    assert json.loads(base64.urlsafe_b64decode(pad(p)))["role"] == role, f"{key}: wrong role"
PY
}

test_backend_required_env_provisioned() {
  # Every env var the backend's startup schema marks required() must reach the backend container,
  # and every one of them that is a secret must be filled by generate-secrets.sh (no CHANGE_ME left).
  mkdir -p "$WORK/reqenv"
  cp "$SELFHOST_DIR/generate-secrets.sh" "$SELFHOST_DIR/.env.example" "$WORK/reqenv/"
  bash "$WORK/reqenv/generate-secrets.sh" "$WORK/reqenv/.env" > "$WORK/reqenv.out" 2>&1
  docker compose -f "$SELFHOST_DIR/docker-compose.yml" --env-file "$WORK/reqenv/.env" config --format json \
    > "$WORK/compose-reqenv.json" 2>/dev/null
  python3 - "$REPO_ROOT/backend/src/app-env-validation.ts" "$WORK/compose-reqenv.json" "$WORK/reqenv/.env" <<'PY'
import json, re, sys
required = re.findall(r"^\s+([A-Z][A-Z0-9_]*): Joi[^\n]*\.required\(\)", open(sys.argv[1]).read(), re.M)
assert required, "no required() keys parsed from app-env-validation.ts"
env = json.load(open(sys.argv[2]))["services"]["backend"]["environment"]
missing = [k for k in required if not env.get(k)]
assert not missing, ("backend env missing or empty for required keys", missing)
gen = dict(l.rstrip("\n").split("=", 1) for l in open(sys.argv[3]) if "=" in l and not l.startswith("#"))
for k in required:
    if k in gen:
        assert gen[k] and gen[k] != "CHANGE_ME", (k, "not generated")
# Fail-closed operator keys without a Joi required(): the auth budget hash key must be generated
# (>= 32 bytes, base64url) and reach the backend, or every sign-in is throttled.
import base64
hk = gen.get("AUTH_CEREMONY_HASH_KEY", "")
assert re.fullmatch(r"[A-Za-z0-9_-]+", hk), "AUTH_CEREMONY_HASH_KEY not generated as base64url"
assert len(base64.urlsafe_b64decode(hk + "=" * (-len(hk) % 4))) >= 32, "AUTH_CEREMONY_HASH_KEY too short"
for k in ("AUTH_CEREMONY_HASH_KEY", "AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT", "AUTH_LOGIN_IDENTIFIER_LIMIT"):
    assert env.get(k), (k, "not passed to the backend")
PY
}

write_drill_stubs() { # docker stub for restore-drill.sh: fake container, test data only
  mkdir -p "$WORK/drill-bin"
  cat > "$WORK/drill-bin/docker" <<'SH'
#!/usr/bin/env bash
# Test stub for restore-drill.sh. STUB_RM_FAIL=1 makes `docker rm -f` fail.
case "${1:-}" in
  info) exit 0 ;;
  run) echo "fakecid0000000000000000" ;;
  exec)
    shift; [ "${1:-}" = -i ] && shift; shift
    case "${1:-}" in
      pg_restore)
        # restore_dump reads the table of contents with -l, then restores with -L <list>.
        if [ "${2:-}" = -l ]; then
          cat >/dev/null
          printf '1; 0 0 TABLE public alpha postgres\n10; 2615 16394 SCHEMA - extensions postgres\n'
          exit 0
        fi
        cat >/dev/null; exit 0 ;;
      sh) cat >/dev/null; exit 0 ;;
      rm) exit 0 ;;
      psql)
        cat >/dev/null
        case "$*" in *"SELECT 1"*) exit 0 ;; esac
        awk 'BEGIN { printf "alpha%c2%cbeta%c0%c", 9, 10, 9, 10 }' ;;
      *) echo "drill stub: unexpected command ${1:-}" >&2; exit 3 ;;
    esac ;;
  rm)
    if [ "${STUB_RM_FAIL:-0}" = 1 ]; then echo "drill stub: rm refused" >&2; exit 1; fi
    exit 0 ;;
  *) echo "drill stub: unexpected $*" >&2; exit 3 ;;
esac
SH
  chmod +x "$WORK/drill-bin/docker"
}

drill_run() { # $1 = archive, $2 = STUB_RM_FAIL; restore-drill.sh with a clean environment and closed stdin
  env -i PATH="$WORK/drill-bin:$WORK/bin:/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" TMPDIR="$WORK" STUB_REAL_OPENSSL="$REAL_OPENSSL" STUB_RM_FAIL="$2" BP_BACKUP_KEY_FILE="$WORK/backup.key" bash "$SELFHOST_DIR/backup/restore-drill.sh" "$1" < /dev/null
}

test_drill_removal_failure_surfaces() {
  write_stubs
  write_drill_stubs
  backup_run "" 1 > "$WORK/drill-backup.out" 2>&1
  set -- "$WORK/backups"/brightpath-*.tar.enc
  [ -f "$1" ]
  archive="$1"
  # Removal works: the drill passes and exits 0.
  drill_run "$archive" 0 > "$WORK/drill-ok.out" 2>&1
  grep -q 'drill PASS' "$WORK/drill-ok.out"
  # Removal fails: the drill's own checks still pass, but the run must exit non-zero and say why on stderr.
  if drill_run "$archive" 1 > "$WORK/drill-rm.out" 2>&1; then
    echo "drill exited 0 although its container was not removed" >&2
    return 1
  fi
  grep -q 'drill PASS' "$WORK/drill-rm.out"
  grep -q 'was not removed' "$WORK/drill-rm.out"
}

test_restore_skips_image_extensions_schema() {
  # restore_dump must drop the dump's "SCHEMA - extensions" TOC entry (the image creates that schema and the
  # DROP fails on its dependents) and restore with -L. Fake docker only: it records the list it receives.
  local bin="$WORK/restore-bin" list="$WORK/restore-list.out" args="$WORK/restore-args.out"
  mkdir -p "$bin"
  cat > "$bin/docker" <<'SH'
#!/usr/bin/env bash
# Test stub for restore_dump (lib-db.sh). STUB_LIST_OUT and STUB_ARGS_OUT receive the list and the pg_restore args.
[ "${1:-}" = exec ] || { echo "restore stub: unexpected $*" >&2; exit 3; }
shift
[ "${1:-}" = -i ] && shift
shift
case "${1:-}" in
  pg_restore)
    if [ "${2:-}" = -l ]; then
      cat >/dev/null
      printf '1; 0 0 TABLE public alpha postgres\n10; 2615 16394 SCHEMA - extensions postgres\n'
      exit 0
    fi
    printf '%s\n' "$*" > "$STUB_ARGS_OUT"; cat >/dev/null; exit 0 ;;
  sh) cat > "$STUB_LIST_OUT"; exit 0 ;;
  rm) exit 0 ;;
  *) echo "restore stub: unexpected ${1:-}" >&2; exit 3 ;;
esac
SH
  chmod +x "$bin/docker"
  printf 'not-a-real-dump\n' > "$WORK/fake.dump"
  env -i PATH="$bin:/usr/bin:/bin" HOME="$WORK" TMPDIR="$WORK" BP_DB_CONTAINER=test-db \
    STUB_LIST_OUT="$list" STUB_ARGS_OUT="$args" \
    bash -c ". '$SELFHOST_DIR/lib-db.sh' && restore_dump '$WORK/fake.dump'" > "$WORK/restore.out" 2>&1 || {
    cat "$WORK/restore.out" >&2
    return 1
  }
  grep -qx '1; 0 0 TABLE public alpha postgres' "$list" || { echo "table entry missing from restore list" >&2; return 1; }
  if grep -q 'SCHEMA - extensions' "$list"; then
    echo "restore list still contains the image-owned extensions schema" >&2
    return 1
  fi
  grep -q -- '-L /tmp/bp-restore-' "$args" || { echo "pg_restore was not run with -L: $(cat "$args")" >&2; return 1; }
}

test_cleanup_rmdir_guarded() {
  local f guard
  guard="$(cat <<'GUARD'
if [ -d "$work" ] && [ -z "$(ls -A "$work")" ]; then rmdir "$work"; fi
GUARD
)"
  for f in "$SELFHOST_DIR/backup/restore.sh" "$SELFHOST_DIR/backup/restore-drill.sh"; do
    if grep -q 'rmdir.*|| true' "$f"; then
      echo "$f still swallows rmdir failures" >&2
      return 1
    fi
    grep -qF -- "$guard" "$f"
  done
}

test_caddy_postgrest_comment_matches_gap() {
  # README.md lists the backend's REST data path as an open gap, so the Caddyfile must not say it is in use.
  grep -qF 'PostgREST stays on the compose network for storage.' "$SELFHOST_DIR/Caddyfile"
  if grep -qF 'internal data calls' "$SELFHOST_DIR/Caddyfile"; then
    echo "Caddyfile still says the backend uses PostgREST" >&2
    return 1
  fi
}

test_crontab_example_contract() {
  node --test "$TESTS_DIR/crontab-example.test.mjs" >/dev/null
}

test_synthetic_seed_contract() {
  # Seed contract and secret handling: passwords stay on stdin, never on argv or in output (seed.sh).
  node --test "$TESTS_DIR/synthetic-seed.test.mjs" >/dev/null
}

test_p7_fixtures_idempotent() {
  # P7 journey fixtures (seed/e2e-principals-p7.sql) in a disposable in-process PGlite: tenant/school scope, no grant
  # written, and a second run changes nothing. No container or staging stack is touched.
  node --test "$TESTS_DIR/seed/e2e-principals-p7-seed.test.mjs" >/dev/null
}

test_envoy_query_apikey_linear() {
  # SEC-F9: the api-gw Lua filters parse ?apikey= in linear time, with the upstream results.
  node --test "$TESTS_DIR/envoy-query-apikey.test.mjs" >/dev/null
}

test_static_shell() {
  for f in "$SELFHOST_DIR"/*.sh "$SELFHOST_DIR"/backup/*.sh "$TESTS_DIR"/*.sh; do
    bash -n "$f"
  done
  if command -v shellcheck >/dev/null 2>&1; then
    shellcheck -x "$SELFHOST_DIR"/*.sh "$SELFHOST_DIR"/backup/*.sh "$TESTS_DIR"/*.sh
  else
    # A missing linter is a failed check, not a pass: install shellcheck to run this test.
    echo "shellcheck not installed: static shell check cannot run" >&2
    return 1
  fi
}

# ---- SEC-F22: archives are authenticated (encrypt-then-MAC) before decryption ----
# An attacker with write access to an offsite bucket but not the backup key must not be able to get bytes
# decrypted and fed to pg_restore or tar. Test data only; docker is stubbed.

f22_published_archive() { # runs one stubbed backup into an emptied backup dir; prints the archive path
  rm -rf "$WORK/backups"
  write_stubs
  backup_run "" 1 > "$WORK/f22-backup.out" 2>&1 || { cat "$WORK/f22-backup.out" >&2; return 1; }
  set -- "$WORK/backups"/brightpath-*.tar.enc
  [ -f "$1" ] && [ -f "$1.hmac" ] || { echo "backup published no archive with an .hmac sidecar" >&2; return 1; }
  printf '%s\n' "$1"
}

f22_unpack() { # $1 = archive, $2 = output dir; unpack_archive from lib-db.sh in a clean subshell
  # shellcheck disable=SC2016 # the inner script expands its own positional arguments
  env -i PATH="/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" BP_BACKUP_KEY_FILE="$WORK/backup.key" \
    bash -c '. "$1/lib-db.sh"; unpack_archive "$2" "$3"' _ "$SELFHOST_DIR" "$1" "$2"
}

f22_reseal_checksum() { # attacker step: recompute the unkeyed .sha256 sidecar so only the MAC can catch tampering
  local a="$1"
  (cd "$(dirname "$a")" && shasum -a 256 "$(basename "$a")") > "$a.sha256"
}

test_sec_f22_mac_matches_reference() {
  local archive want got
  archive="$(f22_published_archive)"
  want="$(python3 -I - "$WORK/backup.key" "$archive" <<'PY2'
import hashlib, hmac, os, sys
key = hashlib.sha256(b"brightpath-backup-hmac-v1-key\n" + open(sys.argv[1], "rb").read()).digest()
msg = b"brightpath-backup-hmac-v1\n" + os.path.basename(sys.argv[2]).encode() + b"\n" + open(sys.argv[2], "rb").read()
print(hmac.new(key, msg, hashlib.sha256).hexdigest() + "  " + os.path.basename(sys.argv[2]))
PY2
)"
  got="$(cat "$archive.hmac")"
  [ "$got" = "$want" ] || { echo "sidecar '$got' != independent HMAC '$want'" >&2; return 1; }
  mkdir -p "$WORK/f22-ok"
  f22_unpack "$archive" "$WORK/f22-ok"
  [ -s "$WORK/f22-ok/dump.custom" ] && [ -s "$WORK/f22-ok/manifest.tsv" ]
}

test_sec_f22_tampered_archive_refused() {
  local archive
  archive="$(f22_published_archive)"
  # Flip one byte of the last ciphertext block (CBC: alters the plaintext tail without breaking the padding
  # check in every case) and reseal the unkeyed checksum, as a bucket-level attacker can.
  python3 -I - "$archive" <<'PY2'
import sys
p = sys.argv[1]
b = bytearray(open(p, "rb").read())
b[-40] ^= 0x01
open(p, "wb").write(bytes(b))
PY2
  f22_reseal_checksum "$archive"
  mkdir -p "$WORK/f22-tamper"
  if f22_unpack "$archive" "$WORK/f22-tamper" > "$WORK/f22-tamper.out" 2>&1; then
    echo "tampered archive was unpacked" >&2; return 1
  fi
  grep -q 'refusing: authentication failed' "$WORK/f22-tamper.out" || { cat "$WORK/f22-tamper.out" >&2; return 1; }
  [ -z "$(ls -A "$WORK/f22-tamper")" ] || { echo "bytes were extracted from a tampered archive" >&2; return 1; }
}

test_sec_f22_missing_or_renamed_mac_refused() {
  local archive newer
  archive="$(f22_published_archive)"
  # Missing sidecar: refused, not a warning.
  mv "$archive.hmac" "$WORK/f22-saved.hmac"
  mkdir -p "$WORK/f22-nomac"
  if f22_unpack "$archive" "$WORK/f22-nomac" > "$WORK/f22-nomac.out" 2>&1; then
    echo "archive without an .hmac sidecar was unpacked" >&2; return 1
  fi
  grep -q 'refusing: no authentication sidecar' "$WORK/f22-nomac.out"
  [ -z "$(ls -A "$WORK/f22-nomac")" ]
  # Rollback: a genuine older archive and its genuine sidecar, renamed to a newer timestamp, is refused.
  newer="$WORK/backups/brightpath-29991231T235959Z.tar.enc"
  cp "$archive" "$newer"
  sed "s#$(basename "$archive")#$(basename "$newer")#" "$WORK/f22-saved.hmac" > "$newer.hmac"
  f22_reseal_checksum "$newer"
  mkdir -p "$WORK/f22-rename"
  if f22_unpack "$newer" "$WORK/f22-rename" > "$WORK/f22-rename.out" 2>&1; then
    echo "renamed archive was unpacked" >&2; return 1
  fi
  grep -q 'refusing: authentication failed' "$WORK/f22-rename.out"
  [ -z "$(ls -A "$WORK/f22-rename")" ]
}

test_sec_f22_restore_refuses_before_database() {
  # restore.sh and restore-drill.sh must stop at the MAC check: no docker/pg_restore call, no destructive restore.
  local archive
  archive="$(f22_published_archive)"
  python3 -I -c 'import sys; p=sys.argv[1]; b=bytearray(open(p,"rb").read()); b[-40]^=1; open(p,"wb").write(bytes(b))' "$archive"
  f22_reseal_checksum "$archive"
  mkdir -p "$WORK/f22-bin"
  printf '#!/usr/bin/env bash\necho "docker $*" >> "%s"\nexit 0\n' "$WORK/f22-docker.log" > "$WORK/f22-bin/docker"
  chmod +x "$WORK/f22-bin/docker"
  if env -i PATH="$WORK/f22-bin:/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" TMPDIR="$WORK" \
      BP_BACKUP_KEY_FILE="$WORK/backup.key" BP_DB_CONTAINER=f22-db BP_STORAGE_DIR="$WORK/f22-storage" \
      bash "$SELFHOST_DIR/backup/restore.sh" "$archive" --force > "$WORK/f22-restore.out" 2>&1 < /dev/null; then
    echo "restore.sh accepted a tampered archive" >&2; return 1
  fi
  grep -q 'refusing: authentication failed' "$WORK/f22-restore.out" || { cat "$WORK/f22-restore.out" >&2; return 1; }
  if [ -s "$WORK/f22-docker.log" ]; then
    echo "restore.sh reached the database after a failed MAC: $(cat "$WORK/f22-docker.log")" >&2; return 1
  fi
  [ ! -e "$WORK/f22-storage" ]
  write_drill_stubs
  if drill_run "$archive" 0 > "$WORK/f22-drill.out" 2>&1; then
    echo "restore-drill accepted a tampered archive" >&2; return 1
  fi
  grep -q 'refusing: authentication failed' "$WORK/f22-drill.out" || { cat "$WORK/f22-drill.out" >&2; return 1; }
  if grep -q 'drill PASS' "$WORK/f22-drill.out"; then echo "drill passed on a tampered archive" >&2; return 1; fi
}

# ---- PR #363 review threads ------------------------------------------------
# Real Postgres in a throwaway container (no network). Needs docker and the image below.

PG_TEST_IMAGE="${BP_TEST_PG_IMAGE:-postgres:16-alpine}"

real_env() { # clean environment with the real docker on PATH; BP_* values come in as arguments
  env -i PATH="$(dirname "$(command -v docker)"):/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" TMPDIR="$WORK" \
    BP_BACKUP_KEY_FILE="$WORK/backup.key" BP_BACKUP_DIR="$WORK/pg-backups" BP_DB_ADMIN=postgres \
    BP_DRILL_IMAGE="$PG_TEST_IMAGE" "$@"
}

make_key() {
  printf 'test-only-passphrase\n' > "$WORK/backup.key"
  chmod 600 "$WORK/backup.key"
}

pg_test_start() { # sets PG_CID; the password lives in a mode-600 env file and is never printed
  local envf="$WORK/pg-test.env" ready=0
  printf 'POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 16)" > "$envf"
  chmod 600 "$envf"
  PG_CID="$(docker run -d --network none --env-file "$envf" "$PG_TEST_IMAGE")" || return 1
  for _ in $(seq 1 90); do
    if docker exec "$PG_CID" psql -X -A -t -U postgres -d postgres -c 'SELECT 1' >/dev/null 2>&1; then
      ready=$((ready + 1))
      [ "$ready" -ge 2 ] && return 0
    else
      ready=0
    fi
    sleep 2
  done
  return 1
}

pg_test_stop() { # removes the container this test started, by ID
  [ -n "${PG_CID:-}" ] && docker rm -f "$PG_CID" >/dev/null 2>&1
  PG_CID=""
}

pg_test_writer_start() { # single-row inserts into public.ledger until the flag file is removed
  PG_WRITER_FLAG="$WORK/writer.on"
  : > "$PG_WRITER_FLAG"
  (
    while [ -f "$PG_WRITER_FLAG" ]; do
      docker exec "$PG_CID" psql -X -q -U postgres -d postgres \
        -c "INSERT INTO public.ledger (note) VALUES ('live')" >/dev/null 2>&1 || true
    done
  ) &
  PG_WRITER_PID=$!
}

pg_test_writer_stop() {
  rm -f "$PG_WRITER_FLAG"
  wait "$PG_WRITER_PID" 2>/dev/null || true
}

test_gotrue_issuer_matches_backend() {
  # backend/src/auth/supabase-token-verification.helper.ts requires iss = SUPABASE_URL + /auth/v1.
  # GoTrue must issue exactly that value from GOTRUE_JWT_ISSUER (PRRT_kwDOP5l1Ds60ZLuN).
  compose_json > "$WORK/compose-iss.json"
  python3 - "$WORK/compose-iss.json" <<'PY'
import json, sys
svc = json.load(open(sys.argv[1]))["services"]
supabase_url = svc["backend"]["environment"]["SUPABASE_URL"]
assert supabase_url.startswith("https://") and supabase_url.rstrip("/") == supabase_url, supabase_url
want = supabase_url + "/auth/v1"
got = svc["auth"]["environment"]["GOTRUE_JWT_ISSUER"]
assert got == want, f"GOTRUE_JWT_ISSUER={got!r}, backend expects {want!r}"
PY
}

test_storage_bytes_round_trip() {
  # Storage objects live in volumes/storage (STORAGE_BACKEND=file), outside the database. The archive must
  # carry them and restore.sh must put them back (PRRT_kwDOP5l1Ds60ZLuR).
  make_key
  pg_test_start || { echo "postgres test container did not become ready" >&2; return 1; }
  trap pg_test_stop EXIT
  docker exec "$PG_CID" psql -X -q -U postgres -d postgres -c \
    "CREATE TABLE public.objects_meta (name text); INSERT INTO public.objects_meta VALUES ('bucket/obj/doc.pdf');"
  mkdir -p "$WORK/storage-src/bucket/obj"
  printf 'OBJECT-PAYLOAD-7f3a\n' > "$WORK/storage-src/bucket/obj/doc.pdf"
  real_env BP_DB_CONTAINER="$PG_CID" BP_STORAGE_DIR="$WORK/storage-src" BP_REMOTES="" BP_ALLOW_LOCAL_ONLY=1 \
    bash "$SELFHOST_DIR/backup/pg-dump-hourly.sh" > "$WORK/rt-backup.out" 2>&1 || { cat "$WORK/rt-backup.out" >&2; return 1; }
  set -- "$WORK/pg-backups"/brightpath-*.tar.enc
  [ -f "$1" ]
  real_env BP_DB_CONTAINER="$PG_CID" BP_STORAGE_DIR="$WORK/storage-restored" \
    bash "$SELFHOST_DIR/backup/restore.sh" "$1" --force > "$WORK/rt-restore.out" 2>&1 || { cat "$WORK/rt-restore.out" >&2; return 1; }
  grep -q 'restore ok' "$WORK/rt-restore.out"
  [ "$(cat "$WORK/storage-restored/bucket/obj/doc.pdf")" = 'OBJECT-PAYLOAD-7f3a' ]
}

test_snapshot_failure_publishes_nothing() {
  # If the snapshot session cannot export, the backup must fail before anything is published.
  write_stubs
  rm -f "$WORK/backups"/brightpath-*
  if STUB_PSQL_FAIL=1 backup_run "" 1 > "$WORK/snapfail.out" 2>&1; then
    echo "backup succeeded although the snapshot session failed" >&2
    return 1
  fi
  grep -q 'snapshot' "$WORK/snapfail.out"
  set -- "$WORK/backups"/brightpath-*
  if [ -e "$1" ]; then
    echo "archive published after snapshot failure: $1" >&2
    return 1
  fi
}

test_manifest_matches_dump_snapshot() {
  # Writes committed while the hourly backup runs must not reach the manifest but miss the dump
  # (PRRT_kwDOP5l1Ds60ZLuU). The restore drill compares the two exactly.
  make_key
  pg_test_start || { echo "postgres test container did not become ready" >&2; return 1; }
  trap 'pg_test_writer_stop; pg_test_stop' EXIT
  docker exec "$PG_CID" psql -X -q -U postgres -d postgres -c \
    "CREATE TABLE public.ledger (id bigserial PRIMARY KEY, note text); INSERT INTO public.ledger (note) SELECT 'seed' FROM generate_series(1, 1000000);"
  pg_test_writer_start
  real_env BP_DB_CONTAINER="$PG_CID" BP_BACKUP_DIR="$WORK/snap-backups" BP_STORAGE_BACKEND=s3 BP_REMOTES="" BP_ALLOW_LOCAL_ONLY=1 \
    bash "$SELFHOST_DIR/backup/pg-dump-hourly.sh" > "$WORK/snap-backup.out" 2>&1 || { cat "$WORK/snap-backup.out" >&2; return 1; }
  pg_test_writer_stop
  live="$(docker exec "$PG_CID" psql -X -A -t -U postgres -d postgres -c "SELECT count(*) FROM public.ledger WHERE note = 'live'")"
  [ "$live" -gt 0 ] || { echo "writer committed no rows during the test" >&2; return 1; }
  set -- "$WORK/snap-backups"/brightpath-*.tar.enc
  [ -f "$1" ]
  real_env BP_BACKUP_DIR="$WORK/snap-backups" BP_DRILL_IMAGE="$PG_TEST_IMAGE" \
    bash "$SELFHOST_DIR/backup/restore-drill.sh" "$1" < /dev/null > "$WORK/snap-drill.out" 2>&1 \
    || { cat "$WORK/snap-drill.out" >&2; return 1; }
  grep -q 'drill PASS' "$WORK/snap-drill.out"
}

# ---- nightly backup and drill ---------------------------------------------

nightly_archive_count() { find "$WORK/backups" -maxdepth 1 -name 'brightpath-*.tar.enc' | wc -l | tr -d ' '; }

nightly_seed_old_archives() { # nine archives dated 2026-01-01, older than anything this run publishes
  local i
  rm -f "$WORK/backups"/brightpath-* "$WORK/backups"/.partial.*
  for i in 1 2 3 4 5 6 7 8 9; do
    printf 'old' > "$WORK/backups/brightpath-20260101T00000${i}Z.tar.enc"
    printf 'old' > "$WORK/backups/brightpath-20260101T00000${i}Z.tar.enc.sha256"
  done
}

test_nightly_keeps_newest_seven() {
  write_stubs
  nightly_seed_old_archives
  BACKUP_SCRIPT="$SELFHOST_DIR/backup/nightly-backup.sh" backup_run "" 1 > "$WORK/nightly-keep.out" 2>&1 || {
    cat "$WORK/nightly-keep.out" >&2
    return 1
  }
  # Nine old archives plus the one this run published: the three oldest go, the newest seven remain.
  [ "$(nightly_archive_count)" = 7 ]
  [ ! -e "$WORK/backups/brightpath-20260101T000003Z.tar.enc" ]
  [ ! -e "$WORK/backups/brightpath-20260101T000003Z.tar.enc.sha256" ]
  [ -e "$WORK/backups/brightpath-20260101T000004Z.tar.enc" ]
  [ -e "$WORK/backups/brightpath-20260101T000009Z.tar.enc" ]
  grep -q 'nightly backup ok' "$WORK/nightly-keep.out"
}

test_nightly_retention_outlives_age_prune() { # PR #529 review: keep=30 must not lose 10-day-old archives
  write_stubs
  nightly_seed_old_archives
  local f
  for f in "$WORK/backups"/brightpath-20260101T*; do touch -t "$(date -v-10d +%Y%m%d%H%M 2>/dev/null || date -d '10 days ago' +%Y%m%d%H%M)" "$f"; done
  BP_NIGHTLY_KEEP=30 BACKUP_SCRIPT="$SELFHOST_DIR/backup/nightly-backup.sh" backup_run "" 1 > "$WORK/nightly-30.out" 2>&1 || {
    cat "$WORK/nightly-30.out" >&2
    return 1
  }
  # Nine ten-day-old archives plus this run's: all ten are within keep=30 and must survive.
  [ "$(nightly_archive_count)" = 10 ]
  [ -e "$WORK/backups/brightpath-20260101T000001Z.tar.enc" ]
}

test_nightly_failure_is_loud_and_prunes_nothing() {
  write_stubs
  nightly_seed_old_archives
  if STUB_PGDUMP_FAIL=1 BACKUP_SCRIPT="$SELFHOST_DIR/backup/nightly-backup.sh" backup_run "" 1 \
    > "$WORK/nightly-fail.out" 2>&1; then
    echo "nightly backup exited 0 although pg_dump failed" >&2
    return 1
  fi
  grep -q 'nightly backup FAILED' "$WORK/nightly-fail.out"
  # A failed backup must not prune: all nine old archives are still there.
  [ "$(nightly_archive_count)" = 9 ]
}

test_nightly_rejects_bad_keep() {
  write_stubs
  local v
  for v in 0 seven; do
    if BP_NIGHTLY_KEEP="$v" BACKUP_SCRIPT="$SELFHOST_DIR/backup/nightly-backup.sh" backup_run "" 1 \
      > "$WORK/nightly-keep-bad.out" 2>&1; then
      echo "accepted BP_NIGHTLY_KEEP='$v'" >&2
      return 1
    fi
    grep -q 'BP_NIGHTLY_KEEP' "$WORK/nightly-keep-bad.out"
    if grep -q 'dumping database' "$WORK/nightly-keep-bad.out"; then
      echo "reached pg_dump with BP_NIGHTLY_KEEP='$v'" >&2
      return 1
    fi
  done
}

test_nightly_crontab_example() {
  local f="$SELFHOST_DIR/backup/crontab.nightly.example" line
  line="$(grep -E '^[0-9*].*nightly-backup\.sh' "$f")"
  [ "$(printf '%s\n' "$line" | grep -c .)" = 1 ]
  grep -q 'flock -n' <<<"$line"
  grep -qF -- ". \"\$BP_ENV\"" <<<"$line"
  grep -qF -- ">>\"\$BP_LOG/nightly-backup.log\" 2>&1" <<<"$line"
  # The key path and any secret come from the env file, never from a line in the crontab.
  if grep -q 'BP_BACKUP_KEY_FILE=' < <(grep -v '^#' "$f"); then
    echo "crontab sets BP_BACKUP_KEY_FILE inline" >&2
    return 1
  fi
}

test_backup_reaches_db_without_a_host_name() {
  # P6 (pg_dump ENOTFOUND): the dump must run inside the database container, so no client resolves a host
  # name. With the compose service absent the script must say so, name the fix, and never reach pg_dump.
  write_stubs
  rm -f "$WORK/backups"/brightpath-*
  if env -i PATH="$WORK/bin:/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" TMPDIR="$WORK" \
    BP_BACKUP_KEY_FILE="$WORK/backup.key" BP_BACKUP_DIR="$WORK/backups" BP_STORAGE_DIR="$WORK/storage" \
    BP_REMOTES="" BP_ALLOW_LOCAL_ONLY=1 \
    bash "$SELFHOST_DIR/backup/pg-dump-hourly.sh" > "$WORK/nodb.out" 2>&1; then
    echo "backup succeeded although no database container was running" >&2
    return 1
  fi
  grep -q 'no database container: compose service db is not running' "$WORK/nodb.out"
  grep -q 'docker compose up -d db' "$WORK/nodb.out"
  if grep -q 'dumping database' "$WORK/nodb.out"; then
    echo "reached pg_dump without a database container" >&2
    return 1
  fi
  set -- "$WORK/backups"/brightpath-*
  if [ -e "$1" ]; then
    echo "archive published without a database container: $1" >&2
    return 1
  fi
}

# This run's own id: the drill names its containers with it, so the leftover check below never sees another
# job's bp-backup-drill-* container on a shared host.
DRILL_RUN_ID="reg-$$-$RANDOM"
drill_leftovers() { docker ps -aq --filter "name=bp-backup-drill-$DRILL_RUN_ID-"; }

drill_env() { # clean environment for backup-drill.sh; the wrapper docker in $WORK/drill-bin comes first
  env -i PATH="$WORK/drill-bin:$(dirname "$(command -v docker)"):/usr/bin:/bin:/usr/sbin:/sbin" \
    HOME="$WORK" TMPDIR="$WORK" BP_DRILL_IMAGE="$PG_TEST_IMAGE" BP_DB_ADMIN=postgres \
    BP_DRILL_RUN_ID="$DRILL_RUN_ID" \
    STUB_REAL_DOCKER="$(command -v docker)" STUB_TAMPER="${STUB_TAMPER:-0}" \
    bash "$SELFHOST_DIR/backup-drill.sh" < /dev/null
}

write_drill_wrapper() { # docker pass-through; STUB_TAMPER=1 changes only the drill's restored-count query
  mkdir -p "$WORK/drill-bin"
  cat > "$WORK/drill-bin/docker" <<'SH'
#!/usr/bin/env bash
# Test wrapper for backup-drill.sh. Every call goes to the real docker. With STUB_TAMPER=1 only the drill's
# own restored-count query (marked bp-drill-count, against the -dst container) loses one row from its
# first count, so the drill must report a mismatch. restore.sh's own manifest check is not touched.
set -o pipefail
case "$*" in
  *-dst*bp-drill-count*)
    if [ "${STUB_TAMPER:-0}" = 1 ]; then
      "$STUB_REAL_DOCKER" "$@" | awk -F'\t' 'BEGIN { OFS = "\t" } NR == 1 && NF == 2 { $2 = $2 - 1 } { print }'
      exit $?
    fi ;;
esac
exec "$STUB_REAL_DOCKER" "$@"
SH
  chmod +x "$WORK/drill-bin/docker"
}

test_backup_drill_round_trip() {
  # Real Postgres in throwaway containers: seed, back up, restore into a fresh container, compare counts.
  write_drill_wrapper
  drill_env > "$WORK/drill-pass.out" 2>&1 || { cat "$WORK/drill-pass.out" >&2; return 1; }
  grep -q 'backup drill PASS' "$WORK/drill-pass.out"
  grep -qE '^drill_grades +120 +120 +ok$' "$WORK/drill-pass.out"
  grep -qE '^drill_empty +0 +0 +ok$' "$WORK/drill-pass.out"
  # Both containers were removed on exit.
  [ -z "$(drill_leftovers)" ]
}

test_backup_drill_detects_row_mismatch() {
  write_drill_wrapper
  if STUB_TAMPER=1 drill_env > "$WORK/drill-tamper.out" 2>&1; then
    echo "drill exited 0 although a restored count was changed" >&2
    return 1
  fi
  grep -q 'MISMATCH' "$WORK/drill-tamper.out"
  grep -q 'backup drill FAIL' "$WORK/drill-tamper.out"
  [ -z "$(drill_leftovers)" ]
}

test_backup_drill_ignores_foreign_containers() {
  # Another job's bp-backup-drill-* container must neither fail this run's leftover check nor be removed by
  # the drill. Fake docker: one foreign container exists; `ps` answers like docker (regex substring on name).
  local bin="$WORK/drill-foreign-bin" id="reg-foreign-$$"
  mkdir -p "$bin"
  cat > "$bin/docker" <<'SH'
#!/usr/bin/env bash
case "$1" in
  ps) pat="${4#name=}"
      case "bp-backup-drill-other-src" in *"$pat"*) echo foreign0001 ;; esac ;;
  *) exit 0 ;;
esac
SH
  chmod +x "$bin/docker"
  [ -n "$(PATH="$bin:$PATH" docker ps -aq --filter name=bp-backup-drill-)" ] # the old unscoped filter sees it
  [ -z "$(PATH="$bin:$PATH" DRILL_RUN_ID="$id" drill_leftovers)" ]            # the run-scoped filter does not
}

test_backup_drill_signal_removes_own_containers() {
  # A TERM while the drill waits on its source database must still remove that run's containers, by id.
  local bin="$WORK/drill-signal-bin" log="$WORK/drill-signal.log" pid i
  mkdir -p "$bin"
  : > "$log"
  cat > "$bin/docker" <<'SH'
#!/usr/bin/env bash
echo "$*" >> "$STUB_LOG"
case "$1" in
  run) echo fakecid0001 ;;
  info) exit 0 ;;
  exec) exit 1 ;;
  ps|rm) exit 0 ;;
esac
SH
  chmod +x "$bin/docker"
  env -i PATH="$bin:/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" TMPDIR="$WORK" STUB_LOG="$log" \
    BP_DRILL_RUN_ID="reg-signal-$$" BP_DB_ADMIN=postgres \
    bash "$SELFHOST_DIR/backup-drill.sh" < /dev/null > "$WORK/drill-signal.out" 2>&1 &
  pid=$!
  for i in $(seq 1 50); do grep -q '^exec ' "$log" && break; sleep 0.2; done
  grep -q "^run -d --name bp-backup-drill-reg-signal-$$-src " "$log"
  kill -TERM "$pid"
  wait "$pid" && { echo "drill exited 0 after TERM" >&2; return 1; }
  grep -q '^rm -f fakecid0001$' "$log"
  grep -q "^ps -aq --filter name=bp-backup-drill-reg-signal-$$-\$" "$log"
}

# ---- portal static host: same origin as /api (ADR-005) ---------------------
# Production Caddyfile over a fixture dist (test data only), stub upstreams on the backend and api-gw
# aliases, all on a private --internal network. Nothing is published on a host port.

PORTAL_CID=""
STUB_CID=""
PORTAL_NET=""

portal_probe_start() { # sets PORTAL_CID, STUB_CID, PORTAL_NET; returns non-zero if Caddy never answers
  local dist="$WORK/portal-dist" stub="$WORK/portal-stub"
  mkdir -p "$dist/assets/js" "$stub"
  printf '<!doctype html><title>PORTAL-INDEX-MARKER</title><script type="module" src="/assets/js/app-abc123.js"></script>\n' > "$dist/index.html"
  printf 'console.log("PORTAL-ASSET-MARKER");\n' > "$dist/assets/js/app-abc123.js"
  cat > "$stub/Caddyfile" <<'CADDY'
{
	auto_https off
	admin off
}
:3000 {
	respond "API-STUB {path}" 200
}
:8000 {
	respond "GOTRUE-STUB {path} limiter-key=[{header.X-BP-Client-IP}]" 200
}
:8081 {
	respond "GOTRUE-STUB {path} limiter-key=[{header.X-BP-Client-IP}]" 200
}
CADDY
  PORTAL_NET="bp-job-selfhost-portal-$(openssl rand -hex 4)"
  docker network create --internal "$PORTAL_NET" >/dev/null || return 1
  STUB_CID="$(docker run -d --name "$PORTAL_NET-stub" --network "$PORTAL_NET" --network-alias backend --network-alias api-gw --network-alias provider-edge \
    --platform linux/arm64 -v "$stub/Caddyfile:/etc/caddy/Caddyfile:ro" "$CADDY_IMAGE")" || return 1
  PORTAL_CID="$(docker run -d --name "$PORTAL_NET-caddy" --network "$PORTAL_NET" --platform linux/arm64 \
    -v "$SELFHOST_DIR/Caddyfile:/etc/caddy/Caddyfile:ro" -v "$dist:/srv/portal:ro" "$CADDY_IMAGE")" || return 1
  for _ in $(seq 1 30); do
    if grep -q 'API-STUB' < <(docker exec "$PORTAL_CID" wget -qO- -T 2 http://127.0.0.1:8080/api/v1/health 2>/dev/null); then
      return 0
    fi
    sleep 1
  done
  return 1
}

portal_probe_stop() { # removes only the containers and network this test created, by ID or name
  [ -n "${PORTAL_CID:-}" ] && docker rm -f "$PORTAL_CID" >/dev/null 2>&1
  [ -n "${STUB_CID:-}" ] && docker rm -f "$STUB_CID" >/dev/null 2>&1
  [ -n "${PORTAL_NET:-}" ] && docker network rm "$PORTAL_NET" >/dev/null 2>&1
  PORTAL_CID=""
  STUB_CID=""
  PORTAL_NET=""
}

portal_get() { # $1 = request path, $2 = result name, then optional extra "Name: value" request headers
  local path="$1" name="$2" h
  shift 2
  local args=()
  # SEC-060: password grants are POST-only; a legitimate limiter probe uses POST.
  if [ "${PORTAL_POST:-0}" = 1 ]; then args+=(--post-data=''); fi
  for h in "$@"; do args+=(--header "$h"); done
  docker exec "$PORTAL_CID" wget -q -S -O - -T 5 ${args[@]+"${args[@]}"} "http://127.0.0.1:8080$path" \
    > "$WORK/$name.body" 2> "$WORK/$name.headers"
}

portal_post() { PORTAL_POST=1 portal_get "$@"; }

portal_header() { # $1 = result name, $2 = header name; prints the value with CR stripped
  awk -v h="$2" '{
    line = $0; sub(/\r$/, "", line)
    name = line; sub(/:.*/, "", name); gsub(/^[ \t]+/, "", name)
    if (tolower(name) == tolower(h)) { sub(/^[^:]*: */, "", line); print line; exit }
  }' "$WORK/$1.headers"
}

expect_portal_header() { # $1 = result name, $2 = header name, $3 = exact expected value
  local got
  got="$(portal_header "$1" "$2")"
  if [ "$got" != "$3" ]; then
    echo "$2 on $1 is '$got', want '$3'" >&2
    return 1
  fi
}

test_portal_dist_mount_read_only() {
  # Caddy must serve the prebuilt SPA from ./portal-dist, read-only, at the path the Caddyfile roots.
  compose_json > "$WORK/compose.json"
  python3 - "$WORK/compose.json" "$SELFHOST_DIR/Caddyfile" <<'PY2'
import json, re, sys
model = json.load(open(sys.argv[1]))
vols = model["services"]["caddy"].get("volumes") or []
hits = [v for v in vols if v.get("target") == "/srv/portal"]
assert len(hits) == 1, f"caddy needs exactly one /srv/portal mount, got {hits}"
v = hits[0]
assert v.get("source", "").rstrip("/").endswith("/portal-dist"), f"/srv/portal not from portal-dist: {v}"
assert v.get("read_only") is True, f"/srv/portal mount is writable: {v}"
assert re.search(r"root \* /srv/portal", open(sys.argv[2]).read()), "Caddyfile does not root the SPA at /srv/portal"
PY2
}

test_portal_csp_rollout_contract() {
  # Requires a real production build; this is not the marker-only routing fixture below.
  node --test "$REPO_ROOT/apps/portal/e2e/selfhost-headers-contract.check.mjs"
}

test_portal_csp_same_origin_only() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  portal_get / csp-index
  portal_get /students/12/grades csp-fallback
  local r csp
  for r in csp-index csp-fallback; do
    csp="$(portal_header "$r" Content-Security-Policy)"
    local target
    target="$(portal_header "$r" Content-Security-Policy-Report-Only)"
    node --input-type=module - "$csp" "$target" "$REPO_ROOT" "$(portal_header "$r" Cross-Origin-Embedder-Policy)" <<'JS'
import { pathToFileURL } from 'node:url';
const { policyErrors } = await import(pathToFileURL(`${process.argv[4]}/scripts/selfhost-portal-policy.mjs`));
const errors = policyErrors({ 'content-security-policy': process.argv[2], 'content-security-policy-report-only': process.argv[3], 'cross-origin-embedder-policy': process.argv[5] });
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
JS
    case "$csp" in
      *"connect-src 'self';"*) ;;
      *) echo "CSP on $r lacks connect-src 'self': '$csp'" >&2; return 1 ;;
    esac
    case "$csp" in
      *"script-src 'self';"*) ;;
      *) echo "CSP on $r lacks a self-only script-src: '$csp'" >&2; return 1 ;;
    esac
    case "$csp" in
      *posthog*|*stripe*|*sentry*|*unsafe-eval*|*fonts.googleapis.com*|*fonts.gstatic.com*|*"*.supabase.co"*)
        echo "CSP on $r admits a host or keyword v1 forbids: '$csp'" >&2; return 1 ;;
    esac
    case "$csp" in *"frame-ancestors 'none'"*) ;; *) echo "CSP on $r lacks frame-ancestors 'none'" >&2; return 1 ;; esac
    local d
    for d in "default-src 'self'" "object-src 'none'" "base-uri 'self'" "form-action 'self'" "frame-src 'none'" \
             "img-src 'self' data: blob:" "font-src 'self' data:" "script-src-attr 'none'"; do
      case "$csp" in *"$d"*) ;; *) echo "CSP on $r lacks \"$d\": '$csp'" >&2; return 1 ;; esac
    done
    local pp
    pp="$(portal_header "$r" Permissions-Policy)"
    for d in "geolocation=()" "microphone=()" "camera=()" "payment=()"; do
      case "$pp" in *"$d"*) ;; *) echo "Permissions-Policy on $r lacks $d: '$pp'" >&2; return 1 ;; esac
    done
  done
}

test_portal_index_no_cache() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  portal_get / index
  grep -q 'PORTAL-INDEX-MARKER' "$WORK/index.body"
  expect_portal_header index Cache-Control "no-cache"
}

test_portal_spa_fallback() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  portal_get /students/12/grades fallback
  grep -q 'PORTAL-INDEX-MARKER' "$WORK/fallback.body"
  expect_portal_header fallback Cache-Control "no-cache"
}

test_portal_api_routes_to_backend() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  portal_get /api/v1/health api
  grep -q 'API-STUB /api/v1/health' "$WORK/api.body"
  if grep -q 'PORTAL-INDEX-MARKER' "$WORK/api.body"; then
    echo "/api/v1/health was served the SPA" >&2
    return 1
  fi
  portal_get /api api-bare
  grep -q 'API-STUB /api' "$WORK/api-bare.body"
  portal_get /auth/v1/.well-known/jwks.json auth 'CF-Connecting-IP: 203.0.113.9'
  grep -q 'GOTRUE-STUB /auth/v1/.well-known/jwks.json' "$WORK/auth.body"
  if portal_get /auth/v1/health auth-health 'CF-Connecting-IP: 203.0.113.9'; then
    echo "unused provider health route was proxied" >&2; return 1
  fi
  grep -q 'HTTP/1.1 404' "$WORK/auth-health.headers"
}

test_portal_headers_present() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  portal_get / hdr-index
  portal_get /api/v1/health hdr-api
  expect_portal_header hdr-index Cross-Origin-Embedder-Policy credentialless
  expect_portal_header hdr-api Cross-Origin-Embedder-Policy ""
  for r in hdr-index hdr-api; do
    expect_portal_header "$r" X-Frame-Options DENY
    expect_portal_header "$r" X-Content-Type-Options nosniff
    expect_portal_header "$r" Referrer-Policy strict-origin-when-cross-origin
    expect_portal_header "$r" Cross-Origin-Opener-Policy same-origin
    expect_portal_header "$r" Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    expect_portal_header "$r" Server ""
  done
}

test_portal_hashed_assets_immutable() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  portal_get /assets/js/app-abc123.js asset
  grep -q 'PORTAL-ASSET-MARKER' "$WORK/asset.body"
  expect_portal_header asset Cache-Control "public, max-age=31536000, immutable"
  # A missing hashed asset must be a 404, not the SPA shell.
  if portal_get /assets/js/missing-zzz.js missing; then
    echo "missing asset returned success" >&2
    return 1
  fi
  grep -q 'HTTP/1.1 404' "$WORK/missing.headers"
  if grep -q 'PORTAL-INDEX-MARKER' "$WORK/missing.body"; then
    echo "missing asset fell back to index.html" >&2
    return 1
  fi
}

# ---- SEC-F12: GoTrue's per-client limits cannot be bypassed on the public origin ----

test_sec_f12_gotrue_rate_limit_keyed() {
  # GoTrue skips every per-client rate limit unless GOTRUE_RATE_LIMIT_HEADER is set; the key must be the header
  # Caddy writes from CF-Connecting-IP.
  compose_json > "$WORK/compose.json"
  python3 - "$WORK/compose.json" "$SELFHOST_DIR/Caddyfile" <<'PY2'
import json, re, sys
env = json.load(open(sys.argv[1]))["services"]["auth"]["environment"]
assert env.get("GOTRUE_RATE_LIMIT_HEADER") == "X-BP-Client-IP", ("GoTrue rate limiting is off", env.get("GOTRUE_RATE_LIMIT_HEADER"))
caddy = open(sys.argv[2]).read()
assert re.search(r"header_up X-BP-Client-IP \{header\.CF-Connecting-IP\}", caddy), "Caddy does not set the limiter key"
PY2
}

test_sec_f12_auth_requires_client_ip() {
  trap portal_probe_stop EXIT
  portal_probe_start || { echo "portal probe did not become ready" >&2; return 1; }
  # The password grant with no client address: refused at Caddy, GoTrue never sees it.
  if portal_post '/auth/v1/token?grant_type=password' f12-nocf; then
    echo "password grant without CF-Connecting-IP was proxied" >&2; return 1
  fi
  grep -q 'HTTP/1.1 403' "$WORK/f12-nocf.headers"
  if grep -q 'GOTRUE-STUB' "$WORK/f12-nocf.body"; then echo "request reached GoTrue" >&2; return 1; fi
  # An empty or non-IP CF-Connecting-IP is refused the same way.
  if portal_post '/auth/v1/token?grant_type=password' f12-junk 'CF-Connecting-IP: not-an-ip'; then
    echo "non-IP CF-Connecting-IP was proxied" >&2; return 1
  fi
  grep -q 'HTTP/1.1 403' "$WORK/f12-junk.headers"
  # A client-chosen limiter key is overwritten with the Cloudflare client address.
  portal_post '/auth/v1/token?grant_type=password' f12-spoof 'CF-Connecting-IP: 203.0.113.7' 'X-BP-Client-IP: 198.51.100.1'
  grep -q 'GOTRUE-STUB /auth/v1/token limiter-key=\[203.0.113.7\]' "$WORK/f12-spoof.body" || { cat "$WORK/f12-spoof.body" >&2; return 1; }
  # Storage keeps its own (capability-scoped) access path and is not affected.
  portal_get '/storage/v1/object/sign/private/x?token=test-token-1' f12-storage
  grep -q 'GOTRUE-STUB /storage/v1/object/sign/private/x' "$WORK/f12-storage.body"
}

# ---- DEC-SETTINGS: staging keys the GoTrue limiter on the peer address (no Cloudflare edge) ----

test_dec_settings_staging_gotrue_limiter() {
  python3 - "$SELFHOST_DIR/staging/Caddyfile.staging" <<'PY2'
import re, sys
staging = open(sys.argv[1]).read()
sup = re.search(r"handle @auth_write \{(.*?)\n\t\}", staging, re.S)
assert sup, "no @auth_write handler in staging"
body = sup.group(1)
assert re.search(r"header_up X-BP-Client-IP \{remote_host\}", body), "staging does not key the limiter on the peer address"
assert "{header.X-BP-Client-IP}" not in body and "{header.CF-Connecting-IP}" not in body, "staging limiter key comes from a client-controlled header"
PY2
}

# ---- runner --------------------------------------------------------------

PASS=0
FAIL=0
run_test() {
  local name="$1" log="$WORK/$1.log" rc
  # Subshell with set -e as a plain command, so the first failing step fails the test.
  ( set -e; "$name" ) > "$log" 2>&1
  rc=$?
  if [ "$rc" -eq 0 ]; then
    PASS=$((PASS + 1))
    echo "PASS $name"
  else
    FAIL=$((FAIL + 1))
    echo "FAIL $name (exit $rc)"
    sed 's/^/    | /' "$log" | tail -n 12
  fi
}

case "$SELECTION" in
  binding) TO_RUN="$BINDING_TESTS" ;;
  hardening) TO_RUN="$HARDENING_TESTS" ;;
  portal) TO_RUN="$PORTAL_TESTS" ;;
  network) TO_RUN="$NETWORK_TESTS" ;;
  all) TO_RUN="$BINDING_TESTS $HARDENING_TESTS $PORTAL_TESTS $NETWORK_TESTS" ;;
  *) TO_RUN="$SELECTION" ;;
esac

for t in $TO_RUN; do
  if ! type "$t" >/dev/null 2>&1; then
    echo "unknown test: $t" >&2
    exit 2
  fi
  run_test "$t"
done

echo "regression: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
