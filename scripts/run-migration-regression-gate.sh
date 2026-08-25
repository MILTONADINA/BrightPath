#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

readonly MINIMUM_MIGRATION_FILES=31
readonly MINIMUM_MIGRATION_TESTS=90
readonly REQUIRED_MIGRATION_FILES=(
  supabase/migrations/tests/r100_atomic_stripe_financial_lifecycle.test.mjs
  supabase/migrations/tests/r101_assessment_grade_max_marks.test.mjs
  supabase/migrations/tests/r101_atomic_stripe_subscription_lifecycle.test.mjs
  supabase/migrations/tests/r101_subscription_collection_reservation.test.mjs
  supabase/migrations/tests/r122_exam_and_reminder_claim_uniqueness.test.mjs
  supabase/migrations/tests/r122_hostel_attendance_natural_key.test.mjs
  supabase/migrations/tests/r122_org_scope_and_grade_release_claims.test.mjs
  supabase/migrations/tests/r122_parental_consent_natural_key.test.mjs
  supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs
  supabase/migrations/tests/r124_announcement_org_scope.test.mjs
  supabase/migrations/tests/r124_currency_canonicalization.test.mjs
  supabase/migrations/tests/r124_drop_unsafe_imported_staff_rpc.test.mjs
  supabase/migrations/tests/r124_live_fee_identity.test.mjs
  supabase/migrations/tests/r124_lms_assignment_contract.test.mjs
  supabase/migrations/tests/r124_primary_bank_account.test.mjs
  supabase/migrations/tests/r124_receipt_verification_statuses.test.mjs
  supabase/migrations/tests/r124_retired_test_role_grant.test.mjs
  supabase/migrations/tests/r124_usage_counter_periods.test.mjs
  supabase/migrations/tests/r93_migrations.test.mjs
  supabase/migrations/tests/r99_late_fee_overcredit.test.mjs
  supabase/migrations/tests/w003_contract_override_actor.test.mjs
  supabase/migrations/tests/w003_department_postgrest_boundary.test.mjs
  supabase/migrations/tests/w003_file_path_claims.test.mjs
  supabase/migrations/tests/w003_session_reauth_proofs.test.mjs
  supabase/migrations/tests/w003_user_session_uniqueness.test.mjs
  supabase/migrations/tests/w006_delete_integrity.test.mjs
  supabase/migrations/tests/w006_mess_bill_invariants.test.mjs
  supabase/migrations/tests/w006_student_import_invariants.test.mjs
  supabase/migrations/tests/w011_bed_allocation_invariants.test.mjs
  supabase/migrations/tests/w011_medical_envelopes.test.mjs
  supabase/migrations/tests/w012_signup_slug_allocation.test.mjs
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
