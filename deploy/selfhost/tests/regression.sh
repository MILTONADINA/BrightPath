#!/usr/bin/env bash
# Regression checks for the self-hosted stack (review round 2 of PR #363).
#   tests/regression.sh [binding|hardening|all|<test_function_name>]
#
# Needs bash, git, openssl, python3 and docker. Caddy runs in the pinned image with --network none.
# Uses throwaway data under a mktemp directory, stubs rclone/docker for the backup script, and never
# starts the Supabase stack, touches live services or reads a real .env file.
set -uo pipefail

TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"
SELFHOST_DIR="$(cd "$TESTS_DIR/.." && pwd)"
REPO_ROOT="$(cd "$SELFHOST_DIR/../.." && pwd)"
EXAMPLE_ENV="$SELFHOST_DIR/.env.example"
CADDY_IMAGE="caddy:2.10.2-alpine"
REAL_OPENSSL="$(command -v openssl)"
SELECTION="${1:-all}"

WORK="$(mktemp -d "${TMPDIR:-/tmp}/bp-selfhost-regression.XXXXXX")" || exit 1
cleanup() { find "$WORK" -depth -delete; }
trap cleanup EXIT

BINDING_TESTS="test_b1_access_log_drops_query test_b1_runtime_log_has_no_token test_b1_runtime_headers_have_no_token test_b2_filled_templates_ignored test_b3_postgrest_not_public test_b4_offsite_targets_enforced test_b5_images_pinned"
HARDENING_TESTS="test_l1_failed_encryption_publishes_nothing test_l1_success_publishes_verified_archive test_l2_signup_disabled_by_default test_l3_db_isolated_from_edge test_l4_secrets_not_on_argv test_drill_removal_failure_surfaces test_cleanup_rmdir_guarded test_caddy_postgrest_comment_matches_gap test_static_shell"

# ---- helpers -------------------------------------------------------------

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
[ "${1:-}" = exec ] || { echo "docker stub: unexpected $*" >&2; exit 3; }
shift
[ "${1:-}" = -i ] && shift
shift
case "${1:-}" in
  pg_dump) cat >/dev/null; [ "${STUB_PGDUMP_FAIL:-0}" = 1 ] && exit 1; echo "FAKE-PG-DUMP" ;;
  psql) cat >/dev/null; [ "${STUB_PSQL_FAIL:-0}" = 1 ] && exit 1; printf 'alpha\t2\nbeta\t0\n' ;;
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
  mkdir -p "$WORK/backups"
}

backup_run() { # $1 = BP_REMOTES, $2 = BP_ALLOW_LOCAL_ONLY; runs the script with a clean environment
  env -i PATH="$WORK/bin:/usr/bin:/bin:/usr/sbin:/sbin" HOME="$WORK" \
    STUB_RCLONE_CONF="$WORK/rclone.test.conf" STUB_REAL_OPENSSL="$REAL_OPENSSL" \
    STUB_PGDUMP_FAIL="${STUB_PGDUMP_FAIL:-0}" STUB_PSQL_FAIL="${STUB_PSQL_FAIL:-0}" \
    STUB_ENC_FAIL="${STUB_ENC_FAIL:-0}" \
    BP_BACKUP_KEY_FILE="$WORK/backup.key" BP_BACKUP_DIR="$WORK/backups" BP_DB_CONTAINER=test-db \
    BP_REMOTES="$1" BP_ALLOW_LOCAL_ONLY="$2" \
    bash "$SELFHOST_DIR/backup/pg-dump-hourly.sh"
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
exact = re.compile(r":v?\d+(\.\d+)+(-[a-z]+)?$")
for name, s in sorted(svc.items()):
    if "build" in s:  # built from backend/, no registry tag to pin
        continue
    assert exact.search(s["image"]), f"{name}: floating or missing tag: {s['image']}"
assert svc["caddy"]["image"] == "caddy:2.10.2-alpine", svc["caddy"]["image"]
PY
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
      pg_restore) cat >/dev/null; exit 0 ;;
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
  all) TO_RUN="$BINDING_TESTS $HARDENING_TESTS" ;;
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
