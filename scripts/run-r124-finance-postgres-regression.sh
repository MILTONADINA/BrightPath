#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

# INV-CONC-001 / INV-MONEY-015: PGlite proves the predicates, but it cannot
# prove PostgreSQL advisory-lock contention between independent connections.
# This runner owns an isolated PostgreSQL 17 container so gate [17] never
# degrades to an environment-variable skip.
# INV-VERIFY-001/002/008/014: the runner selftests its TAP floor, requires a
# live Docker daemon, pins the real-PostgreSQL suite and fails on any skipped,
# missing, or non-passing test.
readonly POSTGRES_IMAGE="postgres:17-alpine"
readonly POSTGRES_USER="brightpath_r124"
readonly POSTGRES_PASSWORD="brightpath-r124-proof-only"
readonly POSTGRES_DATABASE="brightpath_r124_lock_proof"
readonly WRITER_POSTGRES_DATABASE="brightpath_r124_lock_writer_proof"
readonly POSTGRES_TEST_FILE="supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs"
readonly POSTGRES_TEST_FLOOR=1
readonly JEST_TEST_FILE="src/finance/captured-cash-quarantine.postgres.integration.spec.ts"
readonly JEST_TEST_FLOOR=11
readonly WRITER_JEST_TEST_FILE="src/finance/finance-writer-callgraph.postgres.integration.spec.ts"
readonly WRITER_JEST_TEST_FLOOR=21
readonly WRITER_SUPABASE_IDENTITIES_FIXTURE="supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql"
readonly WRITER_BASELINE="backend/prisma/migrations/0_baseline/migration.sql"
readonly WRITER_APPLIED_DDL="backend/prisma/applied-ddl.sql"
readonly WRITER_STRIPE_DDL="supabase/migrations/20260814120000_atomic_stripe_financial_lifecycle.sql"
readonly WRITER_RECEIPT_DDL="supabase/migrations/20260825100000_allow_receipt_verification_payment_statuses.sql"
readonly WRITER_R124_DDL="supabase/migrations/20260826090000_finance_relation_coherence_materializations.sql"

tap_metric() {
  _tap_output="$1"
  _tap_name="$2"
  printf '%s\n' "$_tap_output" \
    | awk -v metric="$_tap_name" '$1 == "#" && $2 == metric && $3 ~ /^[0-9]+$/ { value=$3 } END { if (value != "") print value }'
}

require_tap_floor() {
  _tap_label="$1"
  _tap_status="$2"
  _tap_floor="$3"
  _tap_output="$4"
  _tap_tests=$(tap_metric "$_tap_output" tests)
  _tap_passes=$(tap_metric "$_tap_output" pass)
  _tap_failures=$(tap_metric "$_tap_output" fail)
  _tap_cancelled=$(tap_metric "$_tap_output" cancelled)
  _tap_skipped=$(tap_metric "$_tap_output" skipped)
  _tap_todo=$(tap_metric "$_tap_output" todo)
  _tap_tests=${_tap_tests:-0}
  _tap_passes=${_tap_passes:-0}
  _tap_failures=${_tap_failures:-0}
  _tap_cancelled=${_tap_cancelled:-0}
  _tap_skipped=${_tap_skipped:-0}
  _tap_todo=${_tap_todo:-0}

  if [ "$_tap_status" -ne 0 ] \
      || [ "$_tap_tests" -lt "$_tap_floor" ] \
      || [ "$_tap_passes" -ne "$_tap_tests" ] \
      || [ "$_tap_failures" -ne 0 ] \
      || [ "$_tap_cancelled" -ne 0 ] \
      || [ "$_tap_skipped" -ne 0 ] \
      || [ "$_tap_todo" -ne 0 ]; then
    echo "FAIL: $_tap_label (exit $_tap_status, $_tap_passes/$_tap_tests passed, floor $_tap_floor, skipped $_tap_skipped, todo $_tap_todo)"
    return 1
  fi
  return 0
}

require_jest_floor() {
  _jest_label="$1"
  _jest_status="$2"
  _jest_floor="$3"
  _jest_tests="$4"
  _jest_passes="$5"
  _jest_tests=${_jest_tests:-0}
  _jest_passes=${_jest_passes:-0}
  if [ "$_jest_status" -ne 0 ] \
      || [ "$_jest_tests" -lt "$_jest_floor" ] \
      || [ "$_jest_passes" -ne "$_jest_tests" ]; then
    echo "FAIL: $_jest_label (exit $_jest_status, $_jest_passes/$_jest_tests passed, floor $_jest_floor)"
    return 1
  fi
  return 0
}

require_plain_balance_contract() {
  _balance_contract="$1"
  if [ "$_balance_contract" != "NEVER:null:null" ]; then
    return 1
  fi
  return 0
}

selftest() {
  _good_tap='# tests 2
# pass 2
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _short_tap='# tests 1
# pass 1
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _partial_tap='# tests 2
# pass 1
# fail 0
# cancelled 0
# skipped 1
# todo 0'
  _failed_tap='# tests 2
# pass 1
# fail 1
# cancelled 0
# skipped 0
# todo 0'

  require_tap_floor selftest 0 2 "$_good_tap" >/dev/null || {
    echo "FAIL: the PostgreSQL TAP floor rejected a complete passing suite"
    return 1
  }
  if require_tap_floor selftest 0 2 "$_short_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor admitted a shrunken suite"
    return 1
  fi
  if require_tap_floor selftest 0 2 "$_partial_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor admitted a skipped test"
    return 1
  fi
  if require_tap_floor selftest 0 2 "$_failed_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor admitted a failed test"
    return 1
  fi
  if require_tap_floor selftest 9 2 "$_good_tap" >/dev/null; then
    echo "FAIL: the PostgreSQL TAP floor ignored the runner exit status"
    return 1
  fi
  require_jest_floor selftest 0 2 2 2 >/dev/null || {
    echo "FAIL: the Jest floor rejected a complete passing suite"
    return 1
  }
  if require_jest_floor selftest 0 3 2 2 >/dev/null; then
    echo "FAIL: the Jest floor admitted a shrunken suite"
    return 1
  fi
  if require_jest_floor selftest 0 2 2 1 >/dev/null; then
    echo "FAIL: the Jest floor admitted a non-passing test"
    return 1
  fi
  if require_jest_floor selftest 9 2 2 2 >/dev/null; then
    echo "FAIL: the Jest floor ignored the runner exit status"
    return 1
  fi
  if require_jest_floor selftest 0 2 0 0 >/dev/null; then
    echo "FAIL: the Jest floor admitted missing summary evidence"
    return 1
  fi
  require_plain_balance_contract "NEVER:null:null" || {
    echo "FAIL: the balance-contract check rejected the canonical plain column"
    return 1
  }
  if require_plain_balance_contract "ALWAYS:present:null"; then
    echo "FAIL: the balance-contract check admitted a generated column"
    return 1
  fi
  echo "PASS: PostgreSQL regression runner selftest (12 mutation cases)"
}

if [ "${1:-}" = "--selftest" ]; then
  if [ "$#" -ne 1 ]; then
    echo "Usage: bash scripts/run-r124-finance-postgres-regression.sh [--selftest]" >&2
    exit 2
  fi
  selftest
  exit $?
fi
if [ "$#" -ne 0 ]; then
  echo "Usage: bash scripts/run-r124-finance-postgres-regression.sh [--selftest]" >&2
  exit 2
fi

if [ ! -f "$POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required real-PostgreSQL proof is missing: $POSTGRES_TEST_FILE"
  exit 1
fi
for _required_file in \
    "backend/$JEST_TEST_FILE" \
    "backend/$WRITER_JEST_TEST_FILE" \
    "$WRITER_SUPABASE_IDENTITIES_FIXTURE" \
    "$WRITER_BASELINE" \
    "$WRITER_APPLIED_DDL" \
    "$WRITER_STRIPE_DDL" \
    "$WRITER_RECEIPT_DDL" \
    "$WRITER_R124_DDL"; do
  if [ ! -f "$_required_file" ]; then
    echo "FAIL: required production-writer PostgreSQL input is missing: $_required_file"
    exit 1
  fi
done
if ! command -v docker >/dev/null 2>&1; then
  echo "FAIL: Docker is required for the mandatory PostgreSQL 17 proof"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  echo "FAIL: the Docker daemon is unavailable; PostgreSQL 17 proof did not run"
  exit 1
fi

RUN_DIR=$(mktemp -d "${TMPDIR:-/tmp}/brightpath-r124-finance-pg.XXXXXX") || {
  echo "FAIL: could not allocate the PostgreSQL proof identity"
  exit 1
}
RUN_TOKEN=${RUN_DIR##*.}
if ! printf '%s' "$RUN_TOKEN" | grep -Eq '^[A-Za-z0-9]+$'; then
  echo "FAIL: invalid PostgreSQL proof identity"
  rmdir "$RUN_DIR" 2>/dev/null || true
  exit 1
fi
CONTAINER_NAME="brightpath-r124-finance-pg-$RUN_TOKEN"
CONTAINER_STARTED=0

cleanup() {
  _cleanup_status="$1"
  trap - EXIT
  if [ "$CONTAINER_STARTED" -eq 1 ]; then
    if ! printf '%s' "$CONTAINER_NAME" \
        | grep -Eq '^brightpath-r124-finance-pg-[A-Za-z0-9]+$'; then
      echo "FAIL: refusing cleanup for an invalid container identity" >&2
      _cleanup_status=1
    elif ! docker rm --force "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: could not remove PostgreSQL proof container $CONTAINER_NAME" >&2
      _cleanup_status=1
    elif docker inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
      echo "FAIL: PostgreSQL proof container survived cleanup: $CONTAINER_NAME" >&2
      _cleanup_status=1
    fi
  fi
  if ! rmdir "$RUN_DIR" 2>/dev/null; then
    echo "FAIL: could not remove PostgreSQL proof identity directory $RUN_DIR" >&2
    _cleanup_status=1
  fi
  exit "$_cleanup_status"
}
trap 'cleanup "$?"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

if ! docker run --detach --rm \
    --name "$CONTAINER_NAME" \
    --label com.brightpath.verification=r124-finance-writer-lock \
    --publish 127.0.0.1::5432 \
    --env "POSTGRES_USER=$POSTGRES_USER" \
    --env "POSTGRES_PASSWORD=$POSTGRES_PASSWORD" \
    --env "POSTGRES_DB=$POSTGRES_DATABASE" \
    --health-cmd "pg_isready -U $POSTGRES_USER -d $POSTGRES_DATABASE" \
    --health-interval 1s \
    --health-timeout 2s \
    --health-retries 45 \
    "$POSTGRES_IMAGE" >/dev/null; then
  echo "FAIL: could not start isolated $POSTGRES_IMAGE"
  exit 1
fi
CONTAINER_STARTED=1

HOST_PORT=$(docker port "$CONTAINER_NAME" 5432/tcp 2>/dev/null \
  | awk -F: '$1 == "127.0.0.1" && $NF ~ /^[0-9]+$/ { print $NF; exit }')
if [ -z "$HOST_PORT" ] || [ "$HOST_PORT" -lt 1 ] || [ "$HOST_PORT" -gt 65535 ]; then
  echo "FAIL: isolated PostgreSQL port was not published on loopback"
  exit 1
fi

health=""
attempt=0
while [ "$attempt" -lt 45 ]; do
  health=$(docker inspect --format '{{.State.Health.Status}}' "$CONTAINER_NAME" 2>/dev/null || true)
  [ "$health" = "healthy" ] && break
  [ "$health" = "unhealthy" ] && break
  attempt=$((attempt + 1))
  sleep 1
done
if [ "$health" != "healthy" ]; then
  echo "FAIL: isolated PostgreSQL 17 did not become healthy (status ${health:-missing})"
  docker logs "$CONTAINER_NAME" 2>&1 || true
  exit 1
fi

POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$POSTGRES_DATABASE"
POSTGRES_OUT=$(R124_POSTGRES_URL="$POSTGRES_URL" \
  node --test --test-reporter=tap "$POSTGRES_TEST_FILE" 2>&1)
POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 finance-writer lock proof" \
    "$POSTGRES_STATUS" \
    "$POSTGRES_TEST_FLOOR" \
    "$POSTGRES_OUT"; then
  printf '%s\n' "$POSTGRES_OUT"
  exit 1
fi

POSTGRES_TESTS=$(tap_metric "$POSTGRES_OUT" tests)

PRISMA_OUT=$(cd backend && DATABASE_URL="$POSTGRES_URL" \
  DIRECT_URL="$POSTGRES_URL" ./node_modules/.bin/prisma generate 2>&1)
PRISMA_STATUS=$?
if [ "$PRISMA_STATUS" -ne 0 ]; then
  echo "FAIL: Prisma generation for production-helper PostgreSQL proof exited $PRISMA_STATUS"
  printf '%s\n' "$PRISMA_OUT"
  exit 1
fi

JEST_OUT=$(cd backend && \
  R124_POSTGRES_URL="$POSTGRES_URL" \
  DATABASE_URL="$POSTGRES_URL" \
  DIRECT_URL="$POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$JEST_TEST_FILE" \
    --colors=false 2>&1)
JEST_STATUS=$?
JEST_PASSES=$(printf '%s\n' "$JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
JEST_TESTS=$(printf '%s\n' "$JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "actual production-helper PostgreSQL proof" \
    "$JEST_STATUS" \
    "$JEST_TEST_FLOOR" \
    "$JEST_TESTS" \
    "$JEST_PASSES"; then
  printf '%s\n' "$JEST_OUT"
  exit 1
fi

# INV-MONEY-011/015, INV-CONTRACT-024, INV-CONC-001: the broader writer proof
# uses the repository's applied database contract, not a hand-written table
# double. A second database keeps its 456-table replay isolated from the small
# R124 predicate fixture above while retaining the same owned PG17 lifecycle.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$WRITER_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated production-writer proof database"
  exit 1
fi
WRITER_IDENTITIES_OUT=$(docker exec -i "$CONTAINER_NAME" \
    psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$WRITER_POSTGRES_DATABASE" \
      < "$WRITER_SUPABASE_IDENTITIES_FIXTURE" 2>&1)
WRITER_IDENTITIES_STATUS=$?
if [ "$WRITER_IDENTITIES_STATUS" -ne 0 ]; then
  echo "FAIL: could not initialize production-writer Supabase identities"
  printf '%s\n' "$WRITER_IDENTITIES_OUT"
  exit 1
fi

apply_writer_ddl() {
  _writer_ddl="$1"
  _writer_ddl_out=$(docker exec -i \
    --env PGOPTIONS='-c client_min_messages=warning' \
    "$CONTAINER_NAME" \
    psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" \
      -d "$WRITER_POSTGRES_DATABASE" < "$_writer_ddl" 2>&1)
  _writer_ddl_status=$?
  if [ "$_writer_ddl_status" -ne 0 ]; then
    echo "FAIL: production-writer schema replay failed: $_writer_ddl"
    printf '%s\n' "$_writer_ddl_out"
    return 1
  fi
}

for _writer_ddl in \
    "$WRITER_BASELINE" \
    "$WRITER_APPLIED_DDL" \
    "$WRITER_STRIPE_DDL" \
    "$WRITER_RECEIPT_DDL" \
    "$WRITER_R124_DDL"; do
  apply_writer_ddl "$_writer_ddl" || exit 1
done

# INV-MONEY-017: the canonical applied contract stores a plain, writer-
# maintained derived balance. Baseline replay begins with a generated column,
# so this catalog assertion proves R124 performed the required conversion
# before any production writer is allowed to execute.
WRITER_BALANCE_CONTRACT=$(docker exec "$CONTAINER_NAME" \
  psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$WRITER_POSTGRES_DATABASE" \
    -Atc "SELECT is_generated || ':' ||
      CASE WHEN generation_expression IS NULL THEN 'null' ELSE 'present' END || ':' ||
      CASE WHEN column_default IS NULL THEN 'null' ELSE 'present' END
      FROM information_schema.columns
      WHERE table_schema='public' AND table_name='invoices'
        AND column_name='balance'" 2>/dev/null)
if ! require_plain_balance_contract "$WRITER_BALANCE_CONTRACT"; then
  echo "FAIL: R124 did not convert invoices.balance to the canonical plain/no-default writer contract (observed ${WRITER_BALANCE_CONTRACT:-missing})"
  exit 1
fi

WRITER_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$WRITER_POSTGRES_DATABASE"
WRITER_JEST_OUT=$(cd backend && \
  R124_WRITER_POSTGRES_URL="$WRITER_POSTGRES_URL" \
  DATABASE_URL="$WRITER_POSTGRES_URL" \
  DIRECT_URL="$WRITER_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$WRITER_JEST_TEST_FILE" \
    --colors=false 2>&1)
WRITER_JEST_STATUS=$?
WRITER_JEST_PASSES=$(printf '%s\n' "$WRITER_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
WRITER_JEST_TESTS=$(printf '%s\n' "$WRITER_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "production finance-writer call-graph PostgreSQL proof" \
    "$WRITER_JEST_STATUS" \
    "$WRITER_JEST_TEST_FLOOR" \
    "$WRITER_JEST_TESTS" \
    "$WRITER_JEST_PASSES"; then
  printf '%s\n' "$WRITER_JEST_OUT"
  exit 1
fi

echo "PASS: real PostgreSQL 17 finance-writer lock proof ($POSTGRES_TESTS/$POSTGRES_TESTS tests, floor $POSTGRES_TEST_FLOOR)"
echo "PASS: actual production-helper PostgreSQL proof ($JEST_PASSES/$JEST_TESTS tests, floor $JEST_TEST_FLOOR)"
echo "PASS: production finance-writer call-graph PostgreSQL proof ($WRITER_JEST_PASSES/$WRITER_JEST_TESTS tests, floor $WRITER_JEST_TEST_FLOOR)"
