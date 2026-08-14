#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

readonly MINIMUM_MIGRATION_FILES=4
readonly MINIMUM_MIGRATION_TESTS=25
readonly REQUIRED_MIGRATION_FILES=(
  supabase/migrations/tests/r93_migrations.test.mjs
  supabase/migrations/tests/r99_late_fee_overcredit.test.mjs
  supabase/migrations/tests/r100_atomic_stripe_financial_lifecycle.test.mjs
  supabase/migrations/tests/r101_subscription_collection_reservation.test.mjs
)

shopt -s nullglob
migration_files=(supabase/migrations/tests/*.test.mjs)
shopt -u nullglob

missing_files=()
for required_file in "${REQUIRED_MIGRATION_FILES[@]}"; do
  if [ ! -f "$required_file" ]; then
    missing_files+=("$required_file")
  fi
done

migration_output=""
migration_status=1
if [ "${#migration_files[@]}" -gt 0 ]; then
  migration_output=$(node --test --test-reporter=tap "${migration_files[@]}" 2>&1)
  migration_status=$?
fi

migration_tests=$(printf '%s\n' "$migration_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
migration_passes=$(printf '%s\n' "$migration_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
migration_tests=${migration_tests:-0}
migration_passes=${migration_passes:-0}

failed=0
if [ "${#migration_files[@]}" -lt "$MINIMUM_MIGRATION_FILES" ]; then
  echo "FAIL: discovered ${#migration_files[@]} migration test files; minimum is $MINIMUM_MIGRATION_FILES"
  failed=1
fi
if [ "${#missing_files[@]}" -gt 0 ]; then
  echo "FAIL: required migration regression file(s) missing:"
  printf '  %s\n' "${missing_files[@]}"
  failed=1
fi
if [ "$migration_status" -ne 0 ]; then
  echo "FAIL: migration test process exited $migration_status"
  printf '%s\n' "$migration_output"
  failed=1
fi
if [ "$migration_tests" -lt "$MINIMUM_MIGRATION_TESTS" ]; then
  echo "FAIL: discovered $migration_tests migration tests; minimum is $MINIMUM_MIGRATION_TESTS"
  failed=1
fi
if [ "$migration_passes" -ne "$migration_tests" ]; then
  echo "FAIL: only $migration_passes/$migration_tests migration tests passed"
  failed=1
fi

if [ "$failed" -ne 0 ]; then
  exit 1
fi

echo "PASS: migration regressions (${#migration_files[@]} files, $migration_passes/$migration_tests tests)"
