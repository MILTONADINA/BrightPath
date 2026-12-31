#!/usr/bin/env bash
# Seeds the self-hosted database with synthetic data (seed/synthetic-seed.sql): one school, one academic year,
# three classes, 60 learners, guardian records (no logins), one published fee version, and one staff account
# per V1 role (platform operator, school administrator, teacher, finance preparer, finance approver).
#
# Usage: ./seed.sh
# Needs the core stack up (db and auth) and migrate.sh applied. Idempotent: a rerun updates the same rows.
# It then bootstraps the seeded platform operator's live PLATFORM grant through the product CLI in the backend
# container (the SQL seed writes user_roles, which is a label, not authority). That step needs the backend
# container up in a development or test runtime (the local staging overlay); a production-mode backend is
# release-restricted, so the CLI refuses there and the step is skipped with a warning.
# Passwords are generated at seed time. They go only to seed-credentials.local.env (mode 600, git-ignored).
# They are never printed, and never on a command line: psql reads them from stdin.
# Environment: BP_DB_CONTAINER (see lib-db.sh); BP_SEED_CREDENTIALS (credentials path, default
# seed-credentials.local.env beside this script; temp files go beside it, so tests can use their own directory).
set -euo pipefail

SELFHOST_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source-path=SCRIPTDIR
# shellcheck source=lib-db.sh
. "$SELFHOST_DIR/lib-db.sh"

SEED_SQL="$SELFHOST_DIR/seed/synthetic-seed.sql"
CREDS="${BP_SEED_CREDENTIALS:-$SELFHOST_DIR/seed-credentials.local.env}"
CREDS_DIR="$(dirname "$CREDS")"
mkdir -p "$CREDS_DIR"

# Runs a command inside the backend container, mirroring lib-db.sh db_exec: the compose service "backend" of this
# directory's project, or BP_BACKEND_CONTAINER when set (the tests use it).
backend_exec() {
  if [ -n "${BP_BACKEND_CONTAINER:-}" ]; then
    docker exec -i "$BP_BACKEND_CONTAINER" "$@"
  else
    (cd "$SELFHOST_DIR" && docker compose exec -T backend "$@")
  fi
}

# The injected operator id is the seeded account's own row: read it back from the database so nothing here
# hard-codes an identifier the seed owns. It must be a live profile, because the CLI refuses any other principal.
seeded_operator_id() {
  local id
  id="$(db_scalar "SELECT p.id FROM public.profiles p JOIN auth.users u ON u.id = p.id WHERE u.email = 'synthetic.operator@example.org' AND p.status = 'active'")"
  printf '%s' "$id" | tr -d '[:space:]'
}

# Live PLATFORM grants held by one principal ($1, already validated as a uuid). The CLI bootstraps the first
# operator only and refuses once one exists, so this is also the idempotency test: a rerun finds the seeded
# operator's grant and leaves it alone instead of failing or duplicating it.
operator_platform_grants() {
  local n
  n="$(db_scalar "SELECT count(*) FROM public.access_grants WHERE scope_kind = 'PLATFORM' AND status = 'ACTIVE' AND effective_to IS NULL AND principal_id = '$1'")"
  printf '%s' "$n" | tr -d '[:space:]'
}

[ -f "$SEED_SQL" ] || { log "missing $SEED_SQL"; exit 1; }

ready="$(db_scalar "SELECT to_regclass('auth.users') IS NOT NULL AND to_regclass('public.user_roles') IS NOT NULL AND to_regclass('public.fee_policy_versions') IS NOT NULL")"
if [ "$ready" != "t" ]; then
  log "refusing: auth.users or the V1 tables are missing. Start auth and run migrate.sh first (see README)."
  exit 1
fi

# The provisional school-defined schema variant (ledger BM-092, feature 24 VR-2) is written only where the
# backend itself says it is a development or test runtime. Absent, unknown or not running: no flag, no row.
variant_flag=""
if runtime="$(backend_exec printenv NODE_ENV </dev/null 2>/dev/null)"; then
  case "$runtime" in
    development | test) variant_flag='\set seed_provisional_variant 1' ;;
  esac
fi
[ -n "$variant_flag" ] || log "provisional schema variant not seeded: the backend does not answer NODE_ENV development or test"

# 32 hex characters per account. Hex keeps the values free of quoting problems in the psql variable line.
gen_pw() { openssl rand -hex 16; }
pw_operator="$(gen_pw)"
pw_admin="$(gen_pw)"
pw_teacher="$(gen_pw)"
pw_preparer="$(gen_pw)"
pw_approver="$(gen_pw)"

# Psql variables first, then the SQL file, all on stdin. The passwords never reach argv or the log.
errfile="$(mktemp "$CREDS_DIR/.seed-errors.XXXXXX")"
tmp="$(mktemp "$CREDS_DIR/.seed-credentials.XXXXXX")"
trap 'rm -f "$errfile" "$tmp"' EXIT
chmod 600 "$tmp"

if ! {
  printf "\\set seed_pw_operator '%s'\n" "$pw_operator"
  printf "\\set seed_pw_admin '%s'\n" "$pw_admin"
  printf "\\set seed_pw_teacher '%s'\n" "$pw_teacher"
  printf "\\set seed_pw_preparer '%s'\n" "$pw_preparer"
  printf "\\set seed_pw_approver '%s'\n" "$pw_approver"
  [ -z "$variant_flag" ] || printf '%s\n' "$variant_flag"
  cat "$SEED_SQL"
} | db_exec psql -X -q -v ON_ERROR_STOP=1 -U "$BP_DB_ADMIN" -d postgres >/dev/null 2>"$errfile"; then
  # Print only the ERROR message lines. Psql's LINE context echoes the statement, and that includes the passwords.
  grep 'ERROR:' "$errfile" | sed 's/LINE [0-9]*:.*//' >&2 || true
  log "seed failed; the transaction was rolled back and no credentials were written"
  exit 1
fi

# The live platform authority. seed/synthetic-seed.sql writes user_roles, which is a label; the backend authorizes
# from access_grants (backend/src/auth/role-grants/school-capability-grants.helper.ts) and refuses every platform
# elevation without a live PLATFORM grant (elevation-proof.helper.ts). A grant is written only by a product path,
# so this calls the product CLI inside the backend container instead of inserting rows here.
bootstrap_platform_operator() {
  local operator_id grants backend_node
  operator_id="$(seeded_operator_id)"
  if ! grep -Eq '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' <<<"$operator_id"; then
    log "refusing: the seeded operator (synthetic.operator@example.org) has no active profile, so there is no principal to bootstrap"
    return 1
  fi
  grants="$(operator_platform_grants "$operator_id")"
  if [ -n "$grants" ] && [ "$grants" != "0" ]; then
    log "the seeded operator already holds a live PLATFORM grant ($grants); the bootstrap CLI grants the first operator only, so nothing to do"
    return 0
  fi
  if ! backend_node="$(backend_exec printenv NODE_ENV 2>/dev/null)"; then
    log "refusing: the backend container is not running, so the product CLI that writes the operator grant cannot run. Start it and rerun seed.sh; the SQL seed is idempotent."
    return 1
  fi
  backend_node="$(printf '%s' "$backend_node" | tr -d '[:space:]')"
  case "$backend_node" in
    development | test) ;;
    *)
      log "operator grant not bootstrapped: the backend runs NODE_ENV='${backend_node:-unset}' and the CLI refuses every runtime that is not development or test (backend/src/cli/bootstrap-platform-operator.ts). Local staging sets development; a production-mode stack refuses product routes anyway."
      return 0
      ;;
  esac
  # BRIGHTPATH_ALLOW_BOOTSTRAP_HOST names the compose database host the CLI would otherwise refuse; DATABASE_URL
  # already points at it inside the container, and no secret is passed here.
  if ! backend_exec env BRIGHTPATH_ALLOW_BOOTSTRAP_HOST=db \
      node dist/cli/bootstrap-platform-operator.js --principal "$operator_id" \
      --reason "selfhost synthetic seed" --i-understand-local-only; then
    log "the operator bootstrap was refused or failed (the CLI line above says which); rerun seed.sh once it is fixed"
    return 1
  fi
  log "platform operator grant bootstrapped for $operator_id through the product CLI"
}

{
  printf '%s\n' "# Synthetic test accounts for the local self-hosted stack. Written by seed.sh; never commit or share."
  printf '%s\n' "# Rerunning seed.sh replaces these passwords. Sign in through the backend with them."
  printf 'SYNTH_OPERATOR_EMAIL=%s\nSYNTH_OPERATOR_PASSWORD=%s\n' "synthetic.operator@example.org" "$pw_operator"
  printf 'SYNTH_ADMIN_EMAIL=%s\nSYNTH_ADMIN_PASSWORD=%s\n' "synthetic.admin@example.org" "$pw_admin"
  printf 'SYNTH_TEACHER_EMAIL=%s\nSYNTH_TEACHER_PASSWORD=%s\n' "synthetic.teacher@example.org" "$pw_teacher"
  printf 'SYNTH_PREPARER_EMAIL=%s\nSYNTH_PREPARER_PASSWORD=%s\n' "synthetic.preparer@example.org" "$pw_preparer"
  printf 'SYNTH_APPROVER_EMAIL=%s\nSYNTH_APPROVER_PASSWORD=%s\n' "synthetic.approver@example.org" "$pw_approver"
} > "$tmp"
# Keep every line this script does not own (seed/e2e-principals.mjs appends its principals' keys here): a rerun
# rotates only the five passwords above, so the enrolled two-step principals stay usable. Values are copied, never printed.
if [ -f "$CREDS" ]; then
  grep -vE '^(# Synthetic test accounts for the local self-hosted stack\.|# Rerunning seed\.sh replaces these passwords\.|SYNTH_(OPERATOR|ADMIN|TEACHER|PREPARER|APPROVER)_(EMAIL|PASSWORD)=)' "$CREDS" >> "$tmp" || true
fi
mv -f "$tmp" "$CREDS"

# The SQL seed has committed and rotated the passwords, so the credentials are saved first: a failed or refused
# operator bootstrap below must never lose them. A rerun regenerates both.
bootstrap_platform_operator || { log "credentials were saved to $CREDS; the operator grant is missing until the bootstrap succeeds"; exit 1; }

log "seeded synthetic school; staff baseline ready (credentials written to $CREDS, mode 600; values not printed)"
