#!/usr/bin/env bash
# BPA-LIBRARY (feature 23): real-PostgreSQL proof.
#
# INV-VERIFY-001/002: both proofs run under a test-count floor, so an empty or
# shrunken suite fails. INV-AUTHZ-003: the grants are proven under a GRANT-ALL
# default ACL. INV-TENANCY-009: the school-scoped migration is executed for real.
#
# Provisions ONE dedicated database on a disposable local PostgreSQL server you
# already run (superuser URL on loopback), replays the repository's migration ledger
# into it (the applied contract, the queued migrations and the library migration), then
# runs the two proofs that need a real server:
#   1. supabase/migrations/tests/r23_bpa_library.test.mjs  (PGlite: constraints,
#      triggers, grants under a GRANT-ALL default ACL, backfill, rollback + re-apply)
#   2. backend/src/library/library-operations.postgres.integration.spec.ts
#      (the production services and the generated Prisma client as service_role:
#      every operation for a school-bound and a tenant-wide caller, cross-school and
#      cross-tenant denials, the checkout / cancel / sweep races, expiry)
# Both are run with a test-count floor, so a skipped, shrunken or empty suite fails.
#
# usage: bash scripts/run-r23-library-postgres-proof.sh postgresql://postgres@127.0.0.1:5432/postgres
#        bash scripts/run-r23-library-postgres-proof.sh --selftest
#
# NOT part of the canonical battery yet: nothing runs it until the orchestrator wires
# it next to scripts/run-r124-finance-postgres-regression.sh (which owns a PostgreSQL
# 17 container lifecycle this script deliberately does not duplicate).
set -uo pipefail
cd "$(dirname "$0")/.."

readonly DATABASE="brightpath_r23_library_proof"
readonly BOOTSTRAP="supabase/migrations/tests/fixtures/r23_library_postgres_bootstrap.sql"
readonly BASELINE="backend/prisma/migrations/0_baseline/migration.sql"
readonly APPLIED_DDL="backend/prisma/applied-ddl.sql"
readonly MIGRATIONS_DIR="supabase/migrations"
# The applied ledger ends here (docs/OWNER_PENDING_MIGRATIONS.md): everything after it
# is queued and replayed in timestamp order.
readonly APPLIED_LEDGER_END="20260726140338"
readonly PGLITE_TEST="supabase/migrations/tests/r23_bpa_library.test.mjs"
readonly PGLITE_FLOOR=11
readonly JEST_SPEC="src/library/library-operations.postgres.integration.spec.ts"
readonly JEST_FLOOR=20
# Queued migrations whose preflight needs hosted-Supabase state (or a hosted-only
# column shape) a disposable server does not have. None touches a library table, a
# user_roles column or the library code paths. Each is tolerated ONLY while it fails
# with its own recorded error; any other failure (or a different error) fails the run.
tolerated_error() { # migration file name -> the error text it must fail with
  case "$1" in
    # baseline carries a generated invoices.balance; the hosted column is plain
    20260726170000_invoices_balance_default_and_backfill.sql)
      echo 'column "balance" can only be updated to DEFAULT' ;;
    # preflight needs the hosted-only public.public_users table
    20260822010000_r122_org_scope_and_grade_release_claims.sql)
      echo 'R122 organization preflight: missing public.public_users' ;;
    # preflight needs the hosted storage / realtime schemas
    20260904220000_emergency_supabase_boundary_containment.sql)
      echo 'Supabase boundary preflight: public/auth/storage/realtime schema is missing' ;;
    *) echo '' ;;
  esac
}

tap_metric() {
  printf '%s\n' "$1" \
    | awk -v metric="$2" '$1 == "#" && $2 == metric && $3 ~ /^[0-9]+$/ { value=$3 } END { if (value != "") print value }'
}

require_tap_floor() { # label status floor output
  _tests=$(tap_metric "$4" tests); _pass=$(tap_metric "$4" pass)
  _fail=$(tap_metric "$4" fail); _skip=$(tap_metric "$4" skipped)
  _cancel=$(tap_metric "$4" cancelled); _todo=$(tap_metric "$4" todo)
  _tests=${_tests:-0}; _pass=${_pass:-0}; _fail=${_fail:-0}
  _skip=${_skip:-0}; _cancel=${_cancel:-0}; _todo=${_todo:-0}
  if [ "$2" -ne 0 ] || [ "$_tests" -lt "$3" ] || [ "$_pass" -ne "$_tests" ] \
      || [ "$_fail" -ne 0 ] || [ "$_skip" -ne 0 ] || [ "$_cancel" -ne 0 ] || [ "$_todo" -ne 0 ]; then
    echo "FAIL: $1 (exit $2, $_pass/$_tests passed, floor $3, skipped $_skip)"
    return 1
  fi
  return 0
}

require_jest_floor() { # label status floor passed total
  _total=${5:-0}; _passed=${4:-0}
  if [ "$2" -ne 0 ] || [ "$_total" -lt "$3" ] || [ "$_passed" -ne "$_total" ]; then
    echo "FAIL: $1 (exit $2, $_passed/$_total passed, floor $3)"
    return 1
  fi
  return 0
}

selftest() {
  _ok='# tests 10
# pass 10
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  require_tap_floor selftest 0 10 "$_ok" >/dev/null || { echo "FAIL: floor rejected a complete suite"; return 1; }
  require_tap_floor selftest 0 10 "${_ok//10/9}" >/dev/null && { echo "FAIL: floor admitted a shrunken suite"; return 1; }
  require_tap_floor selftest 1 10 "$_ok" >/dev/null && { echo "FAIL: floor ignored the exit status"; return 1; }
  require_tap_floor selftest 0 9 "${_ok/skipped 0/skipped 1}" >/dev/null && { echo "FAIL: floor admitted a skipped test"; return 1; }
  require_jest_floor selftest 0 20 20 20 >/dev/null || { echo "FAIL: jest floor rejected a complete suite"; return 1; }
  require_jest_floor selftest 0 20 19 19 >/dev/null && { echo "FAIL: jest floor admitted a shrunken suite"; return 1; }
  require_jest_floor selftest 0 20 19 20 >/dev/null && { echo "FAIL: jest floor admitted a failed test"; return 1; }
  require_jest_floor selftest 0 20 0 0 >/dev/null && { echo "FAIL: jest floor admitted missing evidence"; return 1; }
  echo "PASS: library PostgreSQL proof runner selftest (8 mutation cases)"
}

if [ "${1:-}" = "--selftest" ]; then selftest; exit $?; fi
if [ "$#" -ne 1 ]; then
  echo "usage: bash scripts/run-r23-library-postgres-proof.sh <postgres-superuser-url> | --selftest" >&2
  exit 2
fi
ADMIN_URL="$1"
for tool in psql node; do
  command -v "$tool" >/dev/null 2>&1 || { echo "FAIL: $tool is required"; exit 1; }
done
for file in "$BOOTSTRAP" "$BASELINE" "$APPLIED_DDL" "$PGLITE_TEST" "backend/$JEST_SPEC" \
    "$MIGRATIONS_DIR/20261009002300_bpa_library.sql"; do
  [ -f "$file" ] || { echo "FAIL: required input is missing: $file"; exit 1; }
done

# The proof drops and recreates its database: only ever a loopback server.
PROOF_URL=$(node -e '
  const url = new URL(process.argv[1]);
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)) {
    console.error("refusing a non-loopback server: " + url.hostname); process.exit(1);
  }
  url.pathname = "/" + process.argv[2];
  console.log(url.toString());
' "$ADMIN_URL" "$DATABASE") || exit 1

export PGOPTIONS='-c client_min_messages=warning'
psql_admin() { psql -X -q -v ON_ERROR_STOP=1 "$ADMIN_URL" "$@"; }
psql_proof() { psql -X -q -v ON_ERROR_STOP=1 "$PROOF_URL" "$@"; }

psql_admin -c "DROP DATABASE IF EXISTS $DATABASE WITH (FORCE)" -c "CREATE DATABASE $DATABASE" \
  || { echo "FAIL: could not create the dedicated database"; exit 1; }
psql_proof -f "$BOOTSTRAP" || { echo "FAIL: Supabase identities fixture"; exit 1; }
for ddl in "$BASELINE" "$APPLIED_DDL"; do
  psql_proof -f "$ddl" >/dev/null || { echo "FAIL: replay of $ddl"; exit 1; }
done

applied=0; tolerated=0
for migration in $(ls "$MIGRATIONS_DIR"/*.sql | sort); do
  name=$(basename "$migration"); stamp=${name%%_*}
  [ "$stamp" -gt "$APPLIED_LEDGER_END" ] || continue
  if MIGRATION_OUT=$(psql_proof -f "$migration" 2>&1); then
    applied=$((applied + 1))
    continue
  fi
  expected=$(tolerated_error "$name")
  if [ -n "$expected" ] && printf '%s\n' "$MIGRATION_OUT" | grep -qF "$expected"; then
    tolerated=$((tolerated + 1))
    echo "TOLERATED (hosted-only): $name -> $expected"
  else
    echo "FAIL: queued migration $name did not apply"
    printf '%s\n' "$MIGRATION_OUT" | grep -m3 ERROR
    exit 1
  fi
done
echo "PASS: replayed $applied queued migrations; tolerated hosted-only failures: $tolerated"
tables=$(psql_proof -At -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_name LIKE 'library\\_%'")
[ "$tables" -ge 16 ] || { echo "FAIL: the library tables are missing ($tables)"; exit 1; }

PGLITE_OUT=$(node --test --test-reporter=tap "$PGLITE_TEST" 2>&1); PGLITE_STATUS=$?
if ! require_tap_floor "library migration PGlite proof" "$PGLITE_STATUS" "$PGLITE_FLOOR" "$PGLITE_OUT"; then
  printf '%s\n' "$PGLITE_OUT"; exit 1
fi
echo "PASS: library migration PGlite proof ($(tap_metric "$PGLITE_OUT" pass)/$(tap_metric "$PGLITE_OUT" tests), floor $PGLITE_FLOOR)"

JEST_OUT=$(cd backend && R23_LIBRARY_POSTGRES_URL="$PROOF_URL" DATABASE_URL="$PROOF_URL" \
  ./node_modules/.bin/jest --config ./test/jest-integration.json --runInBand \
    --runTestsByPath "$JEST_SPEC" --colors=false 2>&1); JEST_STATUS=$?
JEST_PASSED=$(printf '%s\n' "$JEST_OUT" | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' | tail -1)
JEST_TOTAL=$(printf '%s\n' "$JEST_OUT" | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' | tail -1)
if ! require_jest_floor "library real-PostgreSQL operations proof" "$JEST_STATUS" "$JEST_FLOOR" "$JEST_PASSED" "$JEST_TOTAL"; then
  printf '%s\n' "$JEST_OUT"; exit 1
fi
echo "PASS: library real-PostgreSQL operations proof ($JEST_PASSED/$JEST_TOTAL, floor $JEST_FLOOR)"
