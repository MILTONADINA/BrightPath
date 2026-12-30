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
# INV-VERIFY-097: the PostgreSQL fixture specs never resolve supabase/ from
# their own directory (that path is outside the canonical backend mount). This
# runner owns the checkout, so it hands the absolute path in.
readonly MIGRATIONS_DIR_ABS="$PWD/supabase/migrations"
readonly POSTGRES_IMAGE="postgres:17-alpine"
readonly POSTGRES_USER="brightpath_r124"
readonly POSTGRES_PASSWORD="brightpath-r124-proof-only"
readonly POSTGRES_DATABASE="brightpath_r124_lock_proof"
readonly WRITER_POSTGRES_DATABASE="brightpath_r124_lock_writer_proof"
readonly SCHOOL_SCOPE_POSTGRES_DATABASE="brightpath_r124_school_scope_proof"
readonly BULK_IMPORT_POSTGRES_DATABASE="brightpath_r124_bulk_import_proof"
readonly BPA_TRANSPORT_POSTGRES_DATABASE="brightpath_bpa_transport_proof"
readonly PASSKEY_POSTGRES_DATABASE="brightpath_r124_passkey_inventory_proof"
readonly NATURAL_KEY_LOCK_POSTGRES_DATABASE="brightpath_natural_key_lock_proof"
readonly NATURAL_KEY_LOCK_JEST_TEST_FILE="src/common/natural-key-lock.postgres.integration.spec.ts"
readonly NATURAL_KEY_LOCK_JEST_TEST_FLOOR=5
readonly RELEASE_OWNER_POSTGRES_DATABASE="brightpath_release_owner_proof"
readonly RELEASE_OWNER_JEST_TEST_FILE="src/release-authority/release-owner-revocation.postgres.integration.spec.ts"
readonly RELEASE_OWNER_JEST_TEST_FLOOR=3
readonly PLATFORM_GRANT_RACE_JEST_TEST_FILE="src/auth/role-grants/platform-grant-race.postgres.integration.spec.ts"
readonly PLATFORM_GRANT_RACE_JEST_TEST_FLOOR=9
# INV-CONC-039: one behavioural case registers only against the owned database.
readonly INVITATION_REISSUE_POSTGRES_DATABASE="brightpath_invitation_reissue_proof"
readonly INVITATION_REISSUE_JEST_TEST_FILE="src/onboarding/onboarding-invitation-reissue.postgres.integration.spec.ts"
readonly INVITATION_REISSUE_JEST_TEST_FLOOR=1
readonly BFF_POSTGRES_DATABASE="brightpath_bff_session_test"
readonly BFF_JEST_TEST_FILE="src/auth/bff-session-store.integration.spec.ts"
readonly BFF_JEST_TEST_FLOOR=32 # 31 actual database cases plus one admission case
readonly POSTGRES_TEST_FILE="supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs"
readonly POSTGRES_TEST_FLOOR=1
readonly SCHOOL_SCOPE_POSTGRES_TEST_FILE="supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs"
readonly SCHOOL_SCOPE_POSTGRES_TEST_FLOOR=9
readonly BULK_IMPORT_POSTGRES_TEST_FILE="supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs"
readonly BULK_IMPORT_POSTGRES_TEST_FLOOR=8
readonly BPA_TRANSPORT_POSTGRES_TEST_FILE="supabase/migrations/tests/bpa_transport.postgres.test.mjs"
readonly BPA_TRANSPORT_POSTGRES_TEST_FLOOR=17
readonly PAYMENT_REVERSAL_RACE_POSTGRES_DATABASE="brightpath_payment_reversal_race_proof"
readonly PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FILE="supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs"
readonly PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FLOOR=3
readonly AID_HEADROOM_POSTGRES_DATABASE="brightpath_aid_headroom_proof"
readonly AID_HEADROOM_POSTGRES_TEST_FILE="supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs"
readonly AID_HEADROOM_POSTGRES_TEST_FLOOR=32
readonly IMPORT_RECOVERY_JEST_TEST_FILE="src/import/bulk-import-recovery.postgres.integration.spec.ts"
readonly IMPORT_RECOVERY_JEST_TEST_FLOOR=26
readonly PASSKEY_JEST_TEST_FILE="src/auth/passkey-credential-inventory.postgres.integration.spec.ts"
readonly PASSKEY_JEST_TEST_FLOOR=2
readonly JEST_TEST_FILE="src/finance/captured-cash-quarantine.postgres.integration.spec.ts"
readonly JEST_TEST_FLOOR=11
readonly WRITER_JEST_TEST_FILE="src/finance/finance-writer-callgraph.postgres.integration.spec.ts"
readonly WRITER_JEST_TEST_FLOOR=21
# INV-MONEY-023 / INV-CONC-001 (G4.4): the ledger headroom proof drives the
# production manual-settlement, allocation and reversal services on the same
# whole-chain writer database, so it shares that database and runs after the
# writer call-graph proof (it resets its own fixture before every case).
readonly LEDGER_HEADROOM_JEST_TEST_FILE="src/finance-collection/ledger/ledger-headroom.postgres.integration.spec.ts"
readonly LEDGER_HEADROOM_JEST_TEST_FLOOR=8
# INV-MONEY-371 (SEC-119): the custody-holder proof runs on its own disposable
# copy of the writer database's whole-chain replay, taken before any writer
# fixture runs. The spec refuses any database not named bp_job_sec119_*. The floor
# is all 19 database cases; the no-database admission case alone cannot meet it.
readonly SETTLEMENT_CUSTODY_POSTGRES_DATABASE="bp_job_sec119_proof"
readonly SETTLEMENT_CUSTODY_JEST_TEST_FILE="src/finance-adjustments/finance-settlement-custody-holder.postgres.integration.spec.ts"
readonly SETTLEMENT_CUSTODY_JEST_TEST_FLOOR=19
readonly WRITER_SUPABASE_IDENTITIES_FIXTURE="supabase/migrations/tests/fixtures/r124_finance_postgres_writer_bootstrap.sql"
# INV-TENANCY-030 (feature 14 FR-015, gate [73] guarded history): the guarded and
# append-only history tables refuse every undeclared change at the database. The
# guards exist only in the migrations, so these proofs run on their own copy of the
# writer database's WHOLE-chain replay (taken before any writer fixture runs) and
# the floor is the exact number of tests the nine files register against it.
# The thesis-read proof (feature 77 FR-025 and FR-016, INV-VERIFY-014) shares it:
# it runs its raw statements against the same migrated schema.
readonly GUARDED_HISTORY_POSTGRES_DATABASE="brightpath_guarded_history_proof"
readonly GUARDED_HISTORY_JEST_TEST_FILES=(
  "src/academic-publication/grade-history-guard.postgres.integration.spec.ts"
  "src/academic/research-history-guard.postgres.integration.spec.ts"
  "src/finance/payout-history-guard.postgres.integration.spec.ts"
  "src/integrations/provider-callback-history-guard.postgres.integration.spec.ts"
  "src/queues/webhook-outbox-history-guard.postgres.integration.spec.ts"
  "src/common/history-no-truncate-guard.postgres.integration.spec.ts"
  "src/sync/native-offline-receipt-history-guard.postgres.integration.spec.ts"
  "src/communication/outbox/comm-outbox-worker-death.postgres.integration.spec.ts"
  "src/university/university-thesis-read.postgres.integration.spec.ts"
)
readonly GUARDED_HISTORY_JEST_TEST_FLOOR=270
# OWNER-2026-11-08-LOCAL / INV-CONTRACT-008: the writer database replays the WHOLE
# repository migration chain, derived from the directory (never a hand list), so
# the proof cannot silently run against a stale schema. The chain begins with the
# Supabase baseline migration, exactly like a real from-scratch replay.
readonly WRITER_MIGRATION_DIR="supabase/migrations"
readonly WRITER_MIN_CHAIN_FILES=200
WRITER_CHAIN_FILES=()
while IFS= read -r _chain_file; do
  WRITER_CHAIN_FILES+=("$_chain_file")
done < <(ls "$WRITER_MIGRATION_DIR"/*.sql 2>/dev/null | LC_ALL=C sort)

# The last "# <metric> N" summary line, from the one canonical TAP parser (INV-VERIFY-223); empty when absent.
tap_metric() {
  printf '%s\n' "$1" | node scripts/lib/node-test-count.mjs --metric "$2"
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
  _school_tap='# tests 9
# pass 9
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _school_short_tap='# tests 8
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _school_skipped_tap='# tests 9
# pass 8
# fail 0
# cancelled 0
# skipped 1
# todo 0'
  _bulk_tap='# tests 8
# pass 8
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _bulk_short_tap='# tests 7
# pass 7
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _transport_tap='# tests 17
# pass 17
# fail 0
# cancelled 0
# skipped 0
# todo 0'
  _transport_short_tap='# tests 16
# pass 16
# fail 0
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
  require_tap_floor selftest 0 "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
      "$_school_tap" >/dev/null || {
    echo "FAIL: the school-scope TAP floor rejected the complete suite"
    return 1
  }
  if require_tap_floor selftest 0 "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
      "$_school_short_tap" >/dev/null; then
    echo "FAIL: the school-scope TAP floor admitted a shrunken suite"
    return 1
  fi
  if require_tap_floor selftest 0 "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
      "$_school_skipped_tap" >/dev/null; then
    echo "FAIL: the school-scope TAP floor admitted a skipped test"
    return 1
  fi
  require_tap_floor selftest 0 "$BULK_IMPORT_POSTGRES_TEST_FLOOR" \
      "$_bulk_tap" >/dev/null || {
    echo "FAIL: the bulk-import TAP floor rejected the complete suite"
    return 1
  }
  if require_tap_floor selftest 0 "$BULK_IMPORT_POSTGRES_TEST_FLOOR" \
      "$_bulk_short_tap" >/dev/null; then
    echo "FAIL: the bulk-import TAP floor admitted a shrunken suite"
    return 1
  fi
  require_tap_floor selftest 0 "$BPA_TRANSPORT_POSTGRES_TEST_FLOOR" \
      "$_transport_tap" >/dev/null || {
    echo "FAIL: the transport TAP floor rejected the complete suite"
    return 1
  }
  if require_tap_floor selftest 0 "$BPA_TRANSPORT_POSTGRES_TEST_FLOOR" \
      "$_transport_short_tap" >/dev/null; then
    echo "FAIL: the transport TAP floor admitted a shrunken suite"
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
  require_jest_floor selftest 0 "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
      "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
      "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the natural-key lock Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
      "$((NATURAL_KEY_LOCK_JEST_TEST_FLOOR - 1))" \
      "$((NATURAL_KEY_LOCK_JEST_TEST_FLOOR - 1))" >/dev/null; then
    echo "FAIL: the natural-key lock Jest floor admitted a shrunken suite"
    return 1
  fi
  require_jest_floor selftest 0 "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
      "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
      "$INVITATION_REISSUE_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the invitation re-issue Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
      "0" "0" >/dev/null; then
    echo "FAIL: the invitation re-issue Jest floor admitted a skipped suite"
    return 1
  fi
  require_jest_floor selftest 0 "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
      "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
      "$LEDGER_HEADROOM_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the ledger headroom Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
      "1" "1" >/dev/null; then
    echo "FAIL: the ledger headroom Jest floor admitted the no-database admission case alone"
    return 1
  fi
  if ! grep -Eq '^    --runTestsByPath "\$SETTLEMENT_CUSTODY_JEST_TEST_FILE" \\$' \
      scripts/run-r124-finance-postgres-regression.sh \
      || [ ! -f "backend/${SETTLEMENT_CUSTODY_JEST_TEST_FILE:-}" ]; then
    echo "FAIL: the settlement custody-holder proof is no longer run by this runner"
    return 1
  fi
  require_jest_floor selftest 0 "$SETTLEMENT_CUSTODY_JEST_TEST_FLOOR" \
      "19" "19" >/dev/null || {
    echo "FAIL: the settlement custody-holder Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$SETTLEMENT_CUSTODY_JEST_TEST_FLOOR" \
      "1" "1" >/dev/null; then
    echo "FAIL: the settlement custody-holder Jest floor admitted the no-database admission case alone"
    return 1
  fi
  require_jest_floor selftest 0 "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "$GUARDED_HISTORY_JEST_TEST_FLOOR" >/dev/null || {
    echo "FAIL: the guarded-history Jest floor rejected a complete suite"
    return 1
  }
  if require_jest_floor selftest 0 "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "$((GUARDED_HISTORY_JEST_TEST_FLOOR - 1))" \
      "$((GUARDED_HISTORY_JEST_TEST_FLOOR - 1))" >/dev/null; then
    echo "FAIL: the guarded-history Jest floor admitted a shrunken suite"
    return 1
  fi
  if require_jest_floor selftest 0 "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
      "${#GUARDED_HISTORY_JEST_TEST_FILES[@]}" \
      "${#GUARDED_HISTORY_JEST_TEST_FILES[@]}" >/dev/null; then
    echo "FAIL: the guarded-history Jest floor admitted the admission-only run (no database)"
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
  echo "PASS: PostgreSQL regression runner selftest (27 mutation cases)"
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
if [ ! -f "$SCHOOL_SCOPE_POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required school-scope PostgreSQL proof is missing: $SCHOOL_SCOPE_POSTGRES_TEST_FILE"
  exit 1
fi
if [ ! -f "$BULK_IMPORT_POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required bulk-import PostgreSQL proof is missing: $BULK_IMPORT_POSTGRES_TEST_FILE"
  exit 1
fi
if [ ! -f "$BPA_TRANSPORT_POSTGRES_TEST_FILE" ]; then
  echo "FAIL: required transport custody PostgreSQL proof is missing: $BPA_TRANSPORT_POSTGRES_TEST_FILE"
  exit 1
fi
for _required_file in \
    "backend/$BFF_JEST_TEST_FILE" \
    "supabase/migrations/20260906020000_durable_bff_sessions.sql" \
    "backend/$IMPORT_RECOVERY_JEST_TEST_FILE" \
    "backend/$PASSKEY_JEST_TEST_FILE" \
    "backend/$INVITATION_REISSUE_JEST_TEST_FILE" \
    "backend/$JEST_TEST_FILE" \
    "backend/$WRITER_JEST_TEST_FILE" \
    "backend/$LEDGER_HEADROOM_JEST_TEST_FILE" \
    "backend/$SETTLEMENT_CUSTODY_JEST_TEST_FILE" \
    "${GUARDED_HISTORY_JEST_TEST_FILES[@]/#/backend/}" \
    "$WRITER_SUPABASE_IDENTITIES_FIXTURE"; do
  if [ ! -f "$_required_file" ]; then
    echo "FAIL: required production-writer PostgreSQL input is missing: $_required_file"
    exit 1
  fi
done
if [ "${#WRITER_CHAIN_FILES[@]}" -lt "$WRITER_MIN_CHAIN_FILES" ]; then
  echo "FAIL: derived only ${#WRITER_CHAIN_FILES[@]} migrations from $WRITER_MIGRATION_DIR (floor $WRITER_MIN_CHAIN_FILES)"
  exit 1
fi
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
CONTAINER_NAME="bp-job-r124-finance-pg-$RUN_TOKEN"
CONTAINER_STARTED=0

cleanup() {
  _cleanup_status="$1"
  trap - EXIT
  if [ "$CONTAINER_STARTED" -eq 1 ]; then
    if ! printf '%s' "$CONTAINER_NAME" \
        | grep -Eq '^bp-job-r124-finance-pg-[A-Za-z0-9]+$'; then
      echo "FAIL: refusing cleanup for an invalid container identity" >&2
      _cleanup_status=1
    elif ! docker rm --force "$CONTAINER_NAME" --volumes >/dev/null 2>&1; then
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
    --health-cmd "pg_isready -h 127.0.0.1 -U $POSTGRES_USER -d $POSTGRES_DATABASE" \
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

# INV-TENANCY-009: execute the exact school-scope migration on PostgreSQL 17.
# A dedicated database prevents its destructive admission fixtures from
# sharing state with either finance proof while retaining this runner's owned
# container lifecycle and fail-closed Docker requirement.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$SCHOOL_SCOPE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated school-scope proof database"
  exit 1
fi
SCHOOL_SCOPE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$SCHOOL_SCOPE_POSTGRES_DATABASE"
SCHOOL_SCOPE_POSTGRES_OUT=$(R124_SCHOOL_SCOPE_POSTGRES_URL="$SCHOOL_SCOPE_POSTGRES_URL" \
  node --test --test-reporter=tap \
    supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs 2>&1)
SCHOOL_SCOPE_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 school-authorization-scope proof" \
    "$SCHOOL_SCOPE_POSTGRES_STATUS" \
    "$SCHOOL_SCOPE_POSTGRES_TEST_FLOOR" \
    "$SCHOOL_SCOPE_POSTGRES_OUT"; then
  printf '%s\n' "$SCHOOL_SCOPE_POSTGRES_OUT"
  exit 1
fi
SCHOOL_SCOPE_POSTGRES_TESTS=$(tap_metric "$SCHOOL_SCOPE_POSTGRES_OUT" tests)

# INV-CONC-036: execute the exact durable bulk-import migration in its own
# database and prove leases, CAS checkpoints, cancellation and receipt atomicity.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$BULK_IMPORT_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated bulk-import proof database"
  exit 1
fi
BULK_IMPORT_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$BULK_IMPORT_POSTGRES_DATABASE"
BULK_IMPORT_POSTGRES_OUT=$(R124_BULK_IMPORT_POSTGRES_URL="$BULK_IMPORT_POSTGRES_URL" \
  node --test --test-reporter=tap \
    supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs 2>&1)
BULK_IMPORT_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 durable bulk-import proof" \
    "$BULK_IMPORT_POSTGRES_STATUS" \
    "$BULK_IMPORT_POSTGRES_TEST_FLOOR" \
    "$BULK_IMPORT_POSTGRES_OUT"; then
  printf '%s\n' "$BULK_IMPORT_POSTGRES_OUT"
  exit 1
fi
BULK_IMPORT_POSTGRES_TESTS=$(tap_metric "$BULK_IMPORT_POSTGRES_OUT" tests)

# INV-CONC-001 / INV-TENANCY-009 / INV-VERIFY-001/008/014 (BPA-TRANSPORT,
# feature 38): execute the exact transport migration on PostgreSQL 17 in its
# own database and prove what PGlite cannot - that two independent sessions
# writing different custody kinds for one learner and trip are serialised, so
# a release and an uncertain report never both commit. The TAP floor below is
# selftested above, and the same clauses are cited by run-migration-regression-
# gate.sh, which ci-local-gates.sh runs as gate [17] and which runs this runner.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$BPA_TRANSPORT_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated transport custody proof database"
  exit 1
fi
BPA_TRANSPORT_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$BPA_TRANSPORT_POSTGRES_DATABASE"
BPA_TRANSPORT_POSTGRES_OUT=$(BPA_TRANSPORT_POSTGRES_URL="$BPA_TRANSPORT_POSTGRES_URL" \
  node --test --test-reporter=tap "$BPA_TRANSPORT_POSTGRES_TEST_FILE" 2>&1)
BPA_TRANSPORT_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 transport custody proof" \
    "$BPA_TRANSPORT_POSTGRES_STATUS" \
    "$BPA_TRANSPORT_POSTGRES_TEST_FLOOR" \
    "$BPA_TRANSPORT_POSTGRES_OUT"; then
  printf '%s\n' "$BPA_TRANSPORT_POSTGRES_OUT"
  exit 1
fi
BPA_TRANSPORT_POSTGRES_TESTS=$(tap_metric "$BPA_TRANSPORT_POSTGRES_OUT" tests)

# INV-MONEY-016 / INV-CONC-001 (PR #436 gate round 3, RACE-1): the reversal
# source binding and the payment money guard must serialise on the payment row.
# PGlite is single-connection, so run the reversal migration chain on
# PostgreSQL 17 in its own database and interleave two sessions. A reversal
# insert and a payment money update may never both commit a mismatched pair.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$PAYMENT_REVERSAL_RACE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated payment reversal race proof database"
  exit 1
fi
PAYMENT_REVERSAL_RACE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$PAYMENT_REVERSAL_RACE_POSTGRES_DATABASE"
PAYMENT_REVERSAL_RACE_POSTGRES_OUT=$(PAYMENT_REVERSAL_RACE_POSTGRES_URL="$PAYMENT_REVERSAL_RACE_POSTGRES_URL" \
  node --test --test-reporter=tap "$PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FILE" 2>&1)
PAYMENT_REVERSAL_RACE_POSTGRES_STATUS=$?
if ! require_tap_floor \
    "real PostgreSQL 17 payment reversal money-binding race proof" \
    "$PAYMENT_REVERSAL_RACE_POSTGRES_STATUS" \
    "$PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FLOOR" \
    "$PAYMENT_REVERSAL_RACE_POSTGRES_OUT"; then
  printf '%s\n' "$PAYMENT_REVERSAL_RACE_POSTGRES_OUT"
  exit 1
fi
PAYMENT_REVERSAL_RACE_POSTGRES_TESTS=$(tap_metric "$PAYMENT_REVERSAL_RACE_POSTGRES_OUT" tests)

# INV-MONEY-043 / INV-CONC-001: exact aid headroom and non-advisory writers.
# This database belongs only to this runner's disposable PostgreSQL container.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$AID_HEADROOM_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create isolated aid headroom proof database"
  exit 1
fi
AID_HEADROOM_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$AID_HEADROOM_POSTGRES_DATABASE"
AID_HEADROOM_POSTGRES_OUT=$(AID_HEADROOM_POSTGRES_URL="$AID_HEADROOM_POSTGRES_URL" \
  node --test --test-reporter=tap "$AID_HEADROOM_POSTGRES_TEST_FILE" 2>&1)
AID_HEADROOM_POSTGRES_STATUS=$?
if ! require_tap_floor "real PostgreSQL 17 aid obligation headroom proof" \
    "$AID_HEADROOM_POSTGRES_STATUS" "$AID_HEADROOM_POSTGRES_TEST_FLOOR" \
    "$AID_HEADROOM_POSTGRES_OUT"; then
  printf '%s\n' "$AID_HEADROOM_POSTGRES_OUT"
  exit 1
fi
AID_HEADROOM_POSTGRES_TESTS=$(tap_metric "$AID_HEADROOM_POSTGRES_OUT" tests)
echo "PASS: real PostgreSQL 17 aid obligation headroom proof ($AID_HEADROOM_POSTGRES_TESTS/$AID_HEADROOM_POSTGRES_TESTS tests, floor $AID_HEADROOM_POSTGRES_TEST_FLOOR)"

PRISMA_OUT=$(cd backend && DATABASE_URL="$POSTGRES_URL" \
  DIRECT_URL="$POSTGRES_URL" ./node_modules/.bin/prisma generate 2>&1)
PRISMA_STATUS=$?
if [ "$PRISMA_STATUS" -ne 0 ]; then
  echo "FAIL: Prisma generation for production-helper PostgreSQL proof exited $PRISMA_STATUS"
  printf '%s\n' "$PRISMA_OUT"
  exit 1
fi

if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$PASSKEY_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned passkey snapshot proof database"
  exit 1
fi
PASSKEY_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$PASSKEY_POSTGRES_DATABASE"
PASSKEY_JEST_OUT=$(cd backend && \
  R124_PASSKEY_POSTGRES_URL="$PASSKEY_POSTGRES_URL" \
  DATABASE_URL="$PASSKEY_POSTGRES_URL" \
  DIRECT_URL="$PASSKEY_POSTGRES_URL" \
  ./node_modules/.bin/jest --config ./test/jest-integration.json \
    --runInBand --runTestsByPath "$PASSKEY_JEST_TEST_FILE" --colors=false 2>&1)
PASSKEY_JEST_STATUS=$?
PASSKEY_JEST_PASSES=$(printf '%s\n' "$PASSKEY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' | tail -1)
PASSKEY_JEST_TESTS=$(printf '%s\n' "$PASSKEY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' | tail -1)
if ! require_jest_floor "actual passkey PostgreSQL snapshot and authority proof" \
    "$PASSKEY_JEST_STATUS" "$PASSKEY_JEST_TEST_FLOOR" \
    "$PASSKEY_JEST_TESTS" "$PASSKEY_JEST_PASSES"; then
  printf '%s\n' "$PASSKEY_JEST_OUT"
  exit 1
fi

IMPORT_RECOVERY_JEST_OUT=$(cd backend && \
  R124_BULK_IMPORT_POSTGRES_URL="$BULK_IMPORT_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  DATABASE_URL="$BULK_IMPORT_POSTGRES_URL" \
  DIRECT_URL="$BULK_IMPORT_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$IMPORT_RECOVERY_JEST_TEST_FILE" \
    --colors=false 2>&1)
IMPORT_RECOVERY_JEST_STATUS=$?
IMPORT_RECOVERY_JEST_PASSES=$(printf '%s\n' "$IMPORT_RECOVERY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
IMPORT_RECOVERY_JEST_TESTS=$(printf '%s\n' "$IMPORT_RECOVERY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "actual production import coordinator/store PostgreSQL proof" \
    "$IMPORT_RECOVERY_JEST_STATUS" \
    "$IMPORT_RECOVERY_JEST_TEST_FLOOR" \
    "$IMPORT_RECOVERY_JEST_TESTS" \
    "$IMPORT_RECOVERY_JEST_PASSES"; then
  printf '%s\n' "$IMPORT_RECOVERY_JEST_OUT"
  exit 1
fi

# INV-CONC-037: the production withNaturalKeyLock helper must run and serialize
# on real PostgreSQL; mocked Prisma cannot see that a void lock result fails
# under $queryRaw.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$NATURAL_KEY_LOCK_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned natural-key lock proof database"
  exit 1
fi
NATURAL_KEY_LOCK_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$NATURAL_KEY_LOCK_POSTGRES_DATABASE"
NATURAL_KEY_LOCK_JEST_OUT=$(cd backend && \
  BP_NATURAL_KEY_LOCK_POSTGRES_URL="$NATURAL_KEY_LOCK_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$NATURAL_KEY_LOCK_JEST_TEST_FILE" \
    --colors=false 2>&1)
NATURAL_KEY_LOCK_JEST_STATUS=$?
NATURAL_KEY_LOCK_JEST_PASSES=$(printf '%s\n' "$NATURAL_KEY_LOCK_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
NATURAL_KEY_LOCK_JEST_TESTS=$(printf '%s\n' "$NATURAL_KEY_LOCK_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "natural-key advisory lock PostgreSQL proof" \
    "$NATURAL_KEY_LOCK_JEST_STATUS" \
    "$NATURAL_KEY_LOCK_JEST_TEST_FLOOR" \
    "$NATURAL_KEY_LOCK_JEST_TESTS" \
    "$NATURAL_KEY_LOCK_JEST_PASSES"; then
  printf '%s\n' "$NATURAL_KEY_LOCK_JEST_OUT"
  exit 1
fi

# INV-AUTHZ-110 (ADR-007 Amendment 4 rulings R1/R2): concurrent revocations
# of the last two release owners cannot both commit, and one bound
# release-control step-up is spent at most once, on real PostgreSQL with
# separate connections (PGlite serializes every connection).
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$RELEASE_OWNER_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned release-owner proof database"
  exit 1
fi
RELEASE_OWNER_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$RELEASE_OWNER_POSTGRES_DATABASE"
RELEASE_OWNER_JEST_OUT=$(cd backend && \
  BP_RELEASE_OWNER_POSTGRES_URL="$RELEASE_OWNER_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$RELEASE_OWNER_JEST_TEST_FILE" \
    --colors=false 2>&1)
RELEASE_OWNER_JEST_STATUS=$?
RELEASE_OWNER_JEST_PASSES=$(printf '%s\n' "$RELEASE_OWNER_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
RELEASE_OWNER_JEST_TESTS=$(printf '%s\n' "$RELEASE_OWNER_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "release-owner revocation and bound step-up PostgreSQL proof" \
    "$RELEASE_OWNER_JEST_STATUS" \
    "$RELEASE_OWNER_JEST_TEST_FLOOR" \
    "$RELEASE_OWNER_JEST_TESTS" \
    "$RELEASE_OWNER_JEST_PASSES"; then
  printf '%s\n' "$RELEASE_OWNER_JEST_OUT"
  exit 1
fi

# SEC-124 / INV-AUTHZ-174: separate invocation after the release-owner suite;
# its schema reset belongs only to this disposable runner-owned database.
PLATFORM_GRANT_RACE_JEST_OUT=$(cd backend && \
  BP_RELEASE_OWNER_POSTGRES_URL="$RELEASE_OWNER_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  ./node_modules/.bin/jest --config ./test/jest-integration.json \
    --maxWorkers=2 --runTestsByPath "$PLATFORM_GRANT_RACE_JEST_TEST_FILE" \
    --colors=false 2>&1)
PLATFORM_GRANT_RACE_JEST_STATUS=$?
PLATFORM_GRANT_RACE_JEST_PASSES=$(printf '%s\n' "$PLATFORM_GRANT_RACE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' | tail -1)
PLATFORM_GRANT_RACE_JEST_TESTS=$(printf '%s\n' "$PLATFORM_GRANT_RACE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' | tail -1)
if ! require_jest_floor "platform grant profile-binding race PostgreSQL proof" \
    "$PLATFORM_GRANT_RACE_JEST_STATUS" "$PLATFORM_GRANT_RACE_JEST_TEST_FLOOR" \
    "$PLATFORM_GRANT_RACE_JEST_TESTS" "$PLATFORM_GRANT_RACE_JEST_PASSES"; then
  printf '%s\n' "$PLATFORM_GRANT_RACE_JEST_OUT"
  exit 1
fi

# INV-CONC-039: the invitation re-issue must run against real PostgreSQL 17
# with the migration's microsecond updated_at, not the mocked Prisma unit spec.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      "$INVITATION_REISSUE_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned invitation re-issue proof database"
  exit 1
fi
INVITATION_REISSUE_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$INVITATION_REISSUE_POSTGRES_DATABASE"
INVITATION_REISSUE_JEST_OUT=$(cd backend && \
  BP_INVITATION_REISSUE_POSTGRES_URL="$INVITATION_REISSUE_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$INVITATION_REISSUE_JEST_TEST_FILE" \
    --colors=false 2>&1)
INVITATION_REISSUE_JEST_STATUS=$?
INVITATION_REISSUE_JEST_PASSES=$(printf '%s\n' "$INVITATION_REISSUE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
INVITATION_REISSUE_JEST_TESTS=$(printf '%s\n' "$INVITATION_REISSUE_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "invitation re-issue PostgreSQL proof (INV-CONC-039)" \
    "$INVITATION_REISSUE_JEST_STATUS" \
    "$INVITATION_REISSUE_JEST_TEST_FLOOR" \
    "$INVITATION_REISSUE_JEST_TESTS" \
    "$INVITATION_REISSUE_JEST_PASSES"; then
  printf '%s\n' "$INVITATION_REISSUE_JEST_OUT"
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
    "${WRITER_CHAIN_FILES[@]}"; do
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

# The cluster-wide identities exist once per cluster, so the guarded-history
# database is a template copy of the freshly replayed writer database rather
# than a second bootstrap.
if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      -T "$WRITER_POSTGRES_DATABASE" \
      "$GUARDED_HISTORY_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create the guarded-history proof database from the whole-chain replay"
  exit 1
fi

if ! docker exec "$CONTAINER_NAME" \
    createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
      -T "$WRITER_POSTGRES_DATABASE" \
      "$SETTLEMENT_CUSTODY_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: could not create the settlement custody-holder proof database from the whole-chain replay"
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

# INV-MONEY-023 / INV-CONC-001 (G4.4): exact string money, row currency and
# conserved settlement/obligation headroom under concurrent production writers.
LEDGER_HEADROOM_JEST_OUT=$(cd backend && \
  R124_WRITER_POSTGRES_URL="$WRITER_POSTGRES_URL" \
  DATABASE_URL="$WRITER_POSTGRES_URL" \
  DIRECT_URL="$WRITER_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$LEDGER_HEADROOM_JEST_TEST_FILE" \
    --colors=false 2>&1)
LEDGER_HEADROOM_JEST_STATUS=$?
LEDGER_HEADROOM_JEST_PASSES=$(printf '%s\n' "$LEDGER_HEADROOM_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
LEDGER_HEADROOM_JEST_TESTS=$(printf '%s\n' "$LEDGER_HEADROOM_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "ledger headroom PostgreSQL proof (G4.4)" \
    "$LEDGER_HEADROOM_JEST_STATUS" \
    "$LEDGER_HEADROOM_JEST_TEST_FLOOR" \
    "$LEDGER_HEADROOM_JEST_TESTS" \
    "$LEDGER_HEADROOM_JEST_PASSES"; then
  printf '%s\n' "$LEDGER_HEADROOM_JEST_OUT"
  exit 1
fi

# INV-MONEY-371 (SEC-119): a settlement names only a current staff member of its
# own tenant and school, and persists nothing for any other holder.
SETTLEMENT_CUSTODY_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$SETTLEMENT_CUSTODY_POSTGRES_DATABASE"
SETTLEMENT_CUSTODY_JEST_OUT=$(cd backend && \
  SEC119_POSTGRES_URL="$SETTLEMENT_CUSTODY_POSTGRES_URL" \
  DATABASE_URL="$SETTLEMENT_CUSTODY_POSTGRES_URL" \
  DIRECT_URL="$SETTLEMENT_CUSTODY_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "$SETTLEMENT_CUSTODY_JEST_TEST_FILE" \
    --colors=false 2>&1)
SETTLEMENT_CUSTODY_JEST_STATUS=$?
SETTLEMENT_CUSTODY_JEST_PASSES=$(printf '%s\n' "$SETTLEMENT_CUSTODY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
SETTLEMENT_CUSTODY_JEST_TESTS=$(printf '%s\n' "$SETTLEMENT_CUSTODY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "settlement custody-holder PostgreSQL proof (INV-MONEY-371)" \
    "$SETTLEMENT_CUSTODY_JEST_STATUS" \
    "$SETTLEMENT_CUSTODY_JEST_TEST_FLOOR" \
    "$SETTLEMENT_CUSTODY_JEST_TESTS" \
    "$SETTLEMENT_CUSTODY_JEST_PASSES"; then
  printf '%s\n' "$SETTLEMENT_CUSTODY_JEST_OUT"
  exit 1
fi

# INV-TENANCY-030 (gate [73] guarded history, feature 14 FR-015): the guard
# proofs run on their own copy of the whole-chain database, taken from the writer
# database right after its replay (before any writer fixture runs), so their
# committed fixture rows never meet the finance writer's resets.
GUARDED_HISTORY_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$GUARDED_HISTORY_POSTGRES_DATABASE"
GUARDED_HISTORY_JEST_OUT=$(cd backend && \
  BP_GUARDED_HISTORY_POSTGRES_URL="$GUARDED_HISTORY_POSTGRES_URL" \
  DATABASE_URL="$GUARDED_HISTORY_POSTGRES_URL" \
  DIRECT_URL="$GUARDED_HISTORY_POSTGRES_URL" \
  ./node_modules/.bin/jest \
    --config ./test/jest-integration.json \
    --runInBand \
    --runTestsByPath "${GUARDED_HISTORY_JEST_TEST_FILES[@]}" \
    --colors=false 2>&1)
GUARDED_HISTORY_JEST_STATUS=$?
GUARDED_HISTORY_JEST_PASSES=$(printf '%s\n' "$GUARDED_HISTORY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' \
  | tail -1)
GUARDED_HISTORY_JEST_TESTS=$(printf '%s\n' "$GUARDED_HISTORY_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' \
  | tail -1)
if ! require_jest_floor \
    "guarded-history PostgreSQL proof (INV-TENANCY-030)" \
    "$GUARDED_HISTORY_JEST_STATUS" \
    "$GUARDED_HISTORY_JEST_TEST_FLOOR" \
    "$GUARDED_HISTORY_JEST_TESTS" \
    "$GUARDED_HISTORY_JEST_PASSES"; then
  printf '%s\n' "$GUARDED_HISTORY_JEST_OUT"
  exit 1
fi

# ADR-005 / INV-CONTRACT-012: run after the legacy fixtures, which own their
# initial cluster-role bootstrap. Only this disposable cluster is changed;
# subsequent BFF tests require the real Supabase BYPASSRLS service-role model.
if ! docker exec "$CONTAINER_NAME" createdb -U "$POSTGRES_USER" -O "$POSTGRES_USER" \
    "$BFF_POSTGRES_DATABASE" >/dev/null 2>&1; then
  echo "FAIL: cannot create the owned BFF session proof database"
  exit 1
fi
HAS_BYPASSRLS=$(docker exec "$CONTAINER_NAME" psql -U "$POSTGRES_USER" -d "$BFF_POSTGRES_DATABASE" \
    -t -A -f /dev/stdin <<< "SELECT rolbypassrls FROM pg_roles WHERE rolname='service_role'" 2>/dev/null | tr -d '[:space:]')
if [ "$HAS_BYPASSRLS" != "t" ]; then
  docker exec "$CONTAINER_NAME" psql -U "$POSTGRES_USER" -d "$BFF_POSTGRES_DATABASE" \
      -f /dev/stdin <<< 'ALTER ROLE service_role BYPASSRLS' >/dev/null 2>&1 || true
fi
BFF_POSTGRES_URL="postgresql://$POSTGRES_USER:$POSTGRES_PASSWORD@127.0.0.1:$HOST_PORT/$BFF_POSTGRES_DATABASE"
BFF_JEST_OUT=$(cd backend && env -i PATH="$PATH" LANG=C LC_ALL=C TZ=UTC \
  BFF_SESSION_TEST_DATABASE_URL="$BFF_POSTGRES_URL" \
  MIGRATIONS_DIR="$MIGRATIONS_DIR_ABS" \
  node node_modules/jest/bin/jest.js --config ./test/jest-integration.json \
    --runInBand --runTestsByPath "$BFF_JEST_TEST_FILE" --colors=false 2>&1)
BFF_JEST_STATUS=$?
BFF_JEST_PASSES=$(printf '%s\n' "$BFF_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\1/p' | tail -1)
BFF_JEST_TESTS=$(printf '%s\n' "$BFF_JEST_OUT" \
  | sed -nE 's/^Tests:[[:space:]]+([0-9]+) passed, ([0-9]+) total$/\2/p' | tail -1)
if ! require_jest_floor "durable BFF session PostgreSQL proof" \
    "$BFF_JEST_STATUS" "$BFF_JEST_TEST_FLOOR" "$BFF_JEST_TESTS" "$BFF_JEST_PASSES"; then
  printf '%s\n' "$BFF_JEST_OUT"
  exit 1
fi
# INV-MONEY-026 / SEC-038: request guards alone cannot fence an admitted effect.
# The component runner owns its own database/container and rejects omissions.
if ! node scripts/run-pg-effect-fences.mjs; then
  echo "FAIL: effect-time finance admission PostgreSQL proof (SEC-038)"
  exit 1
fi
echo "PASS: durable BFF session PostgreSQL proof ($BFF_JEST_PASSES/$BFF_JEST_TESTS tests, floor $BFF_JEST_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 finance-writer lock proof ($POSTGRES_TESTS/$POSTGRES_TESTS tests, floor $POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 school-authorization-scope proof ($SCHOOL_SCOPE_POSTGRES_TESTS/$SCHOOL_SCOPE_POSTGRES_TESTS tests, floor $SCHOOL_SCOPE_POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 durable bulk-import proof ($BULK_IMPORT_POSTGRES_TESTS/$BULK_IMPORT_POSTGRES_TESTS tests, floor $BULK_IMPORT_POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 transport custody proof ($BPA_TRANSPORT_POSTGRES_TESTS/$BPA_TRANSPORT_POSTGRES_TESTS tests, floor $BPA_TRANSPORT_POSTGRES_TEST_FLOOR)"
echo "PASS: real PostgreSQL 17 payment reversal money-binding race proof ($PAYMENT_REVERSAL_RACE_POSTGRES_TESTS/$PAYMENT_REVERSAL_RACE_POSTGRES_TESTS tests, floor $PAYMENT_REVERSAL_RACE_POSTGRES_TEST_FLOOR)"
echo "PASS: actual production import coordinator/store PostgreSQL proof ($IMPORT_RECOVERY_JEST_PASSES/$IMPORT_RECOVERY_JEST_TESTS tests, floor $IMPORT_RECOVERY_JEST_TEST_FLOOR)"
echo "PASS: actual passkey PostgreSQL snapshot and authority proof ($PASSKEY_JEST_PASSES/$PASSKEY_JEST_TESTS tests, floor $PASSKEY_JEST_TEST_FLOOR)"
echo "PASS: actual production-helper PostgreSQL proof ($JEST_PASSES/$JEST_TESTS tests, floor $JEST_TEST_FLOOR)"
echo "PASS: natural-key advisory lock PostgreSQL proof ($NATURAL_KEY_LOCK_JEST_PASSES/$NATURAL_KEY_LOCK_JEST_TESTS tests, floor $NATURAL_KEY_LOCK_JEST_TEST_FLOOR)"
echo "PASS: release-owner revocation and bound step-up PostgreSQL proof ($RELEASE_OWNER_JEST_PASSES/$RELEASE_OWNER_JEST_TESTS tests, floor $RELEASE_OWNER_JEST_TEST_FLOOR)"
echo "PASS: platform grant profile-binding race PostgreSQL proof ($PLATFORM_GRANT_RACE_JEST_PASSES/$PLATFORM_GRANT_RACE_JEST_TESTS tests, floor $PLATFORM_GRANT_RACE_JEST_TEST_FLOOR)"
echo "PASS: invitation re-issue PostgreSQL proof ($INVITATION_REISSUE_JEST_PASSES/$INVITATION_REISSUE_JEST_TESTS tests, floor $INVITATION_REISSUE_JEST_TEST_FLOOR)"
echo "PASS: production finance-writer call-graph PostgreSQL proof ($WRITER_JEST_PASSES/$WRITER_JEST_TESTS tests, floor $WRITER_JEST_TEST_FLOOR)"
echo "PASS: ledger headroom PostgreSQL proof ($LEDGER_HEADROOM_JEST_PASSES/$LEDGER_HEADROOM_JEST_TESTS tests, floor $LEDGER_HEADROOM_JEST_TEST_FLOOR)"
echo "PASS: settlement custody-holder PostgreSQL proof ($SETTLEMENT_CUSTODY_JEST_PASSES/$SETTLEMENT_CUSTODY_JEST_TESTS tests, floor $SETTLEMENT_CUSTODY_JEST_TEST_FLOOR)"
echo "PASS: guarded-history PostgreSQL proof ($GUARDED_HISTORY_JEST_PASSES/$GUARDED_HISTORY_JEST_TESTS tests, floor $GUARDED_HISTORY_JEST_TEST_FLOOR)"
