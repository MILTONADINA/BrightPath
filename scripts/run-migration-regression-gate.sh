#!/usr/bin/env bash

set -uo pipefail
cd "$(dirname "$0")/.."

readonly MINIMUM_MIGRATION_FILES=199
readonly MINIMUM_PORTABLE_MIGRATION_TESTS=1304
readonly MINIMUM_R124_FINANCE_PGLITE_TESTS=46
readonly MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS=5
readonly MINIMUM_MIGRATION_TESTS=1355
readonly R124_FINANCE_PGLITE_FILE="supabase/migrations/tests/r124_finance_relation_coherence.test.mjs"
readonly R124_SCHOOL_SCOPE_PGLITE_FILE="supabase/migrations/tests/r124_school_authorization_scope.test.mjs"
readonly R124_FINANCE_POSTGRES_FILE="supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs"
readonly R124_SCHOOL_SCOPE_POSTGRES_FILE="supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs"
readonly R124_BULK_IMPORT_POSTGRES_FILE="supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs"
readonly BPA_TRANSPORT_POSTGRES_FILE="supabase/migrations/tests/bpa_transport.postgres.test.mjs"
readonly PAYMENT_REVERSAL_RACE_POSTGRES_FILE="supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs"
readonly AID_HEADROOM_POSTGRES_FILE="supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs"
readonly REQUIRED_MIGRATION_FILES=(
  supabase/migrations/tests/w2_09a_aid_headroom.postgres.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-ASSIGNMENT-001.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-CALENDAR-001.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-COHORT-001.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-COMMIT-001.status-enablement.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-POLICY-001.test.mjs
  supabase/migrations/tests/BP-ATTENDANCE-SESSION-001.test.mjs
  supabase/migrations/tests/audit_logs_school_id.test.mjs
  supabase/migrations/tests/bff_session_stale_handle.test.mjs
  supabase/migrations/tests/bpa_transport.postgres.test.mjs
  supabase/migrations/tests/bpa_transport.test.mjs
  supabase/migrations/tests/comm-dispatch-messages.test.mjs
  supabase/migrations/tests/comm-dispatch-reference-contract.test.mjs
  supabase/migrations/tests/fee_policy_versions.test.mjs
  supabase/migrations/tests/fr016_grades_organization_scope.test.mjs
  supabase/migrations/tests/grade_revisions_truncate_guard.test.mjs
  supabase/migrations/tests/grade_revisions_withdrawal_assertions.test.mjs
  supabase/migrations/tests/grade_revisions_withdrawal_lock.test.mjs
  supabase/migrations/tests/grade_revisions_withdrawal_ledger_guard.test.mjs
  supabase/migrations/tests/grant_store_truncate_guard.test.mjs
  supabase/migrations/tests/history_append_only_guards.test.mjs
  supabase/migrations/tests/import_audit_outcome_unique.test.mjs
  supabase/migrations/tests/invitation_legacy_token_erasure.test.mjs
  supabase/migrations/tests/invitation_legacy_token_expiry.test.mjs
  supabase/migrations/tests/payment_reversal_ledger.test.mjs
  supabase/migrations/tests/payment_reversal_source_money_binding.test.mjs
  supabase/migrations/tests/payment_reversal_money_binding_race.postgres.test.mjs
  supabase/migrations/tests/provisioning_identity_custody_fence.test.mjs
  supabase/migrations/tests/r100_atomic_stripe_financial_lifecycle.test.mjs
  supabase/migrations/tests/r101_assessment_grade_max_marks.test.mjs
  supabase/migrations/tests/r101_atomic_stripe_subscription_lifecycle.test.mjs
  supabase/migrations/tests/r101_subscription_collection_reservation.test.mjs
  supabase/migrations/tests/r122_exam_and_reminder_claim_uniqueness.test.mjs
  supabase/migrations/tests/r122_hostel_attendance_natural_key.test.mjs
  supabase/migrations/tests/r122_org_scope_and_grade_release_claims.test.mjs
  supabase/migrations/tests/r122_parental_consent_natural_key.test.mjs
  supabase/migrations/tests/r122_postgrest_privilege_boundaries.test.mjs
  supabase/migrations/tests/r123_boarding_organization_ownership.test.mjs
  supabase/migrations/tests/release_authority_control_plane.test.mjs
  supabase/migrations/tests/adr007_amendment4_release_control_storage.test.mjs
  supabase/migrations/tests/control_plane_pending_elevations_amendment7.test.mjs
  supabase/migrations/tests/operator_stepup_v4.test.mjs
  supabase/migrations/tests/r124_announcement_org_scope.test.mjs
  supabase/migrations/tests/r124_bulk_import_jobs.postgres.test.mjs
  supabase/migrations/tests/r124_currency_canonicalization.test.mjs
  supabase/migrations/tests/r124_drop_unsafe_imported_staff_rpc.test.mjs
  supabase/migrations/tests/r124_durable_realtime_producers.test.mjs
  supabase/migrations/tests/r124_finance_relation_coherence.test.mjs
  supabase/migrations/tests/r124_finance_writer_lock_concurrency.test.mjs
  supabase/migrations/tests/r124_live_fee_identity.test.mjs
  supabase/migrations/tests/r124_lms_assignment_contract.test.mjs
  supabase/migrations/tests/r124_primary_bank_account.test.mjs
  supabase/migrations/tests/r124_receipt_verification_statuses.test.mjs
  supabase/migrations/tests/r124_retired_test_role_grant.test.mjs
  supabase/migrations/tests/r124_school_authorization_scope.postgres.test.mjs
  supabase/migrations/tests/r124_school_authorization_scope.test.mjs
  supabase/migrations/tests/r124_usage_counter_periods.test.mjs
  supabase/migrations/tests/r51_conv_participants_insert_bind_conversation.test.mjs
  supabase/migrations/tests/r55_conversation_and_deny_policies.test.mjs
  supabase/migrations/tests/r93_migrations.test.mjs
  supabase/migrations/tests/r99_late_fee_overcredit.test.mjs
  supabase/migrations/tests/risk_alerts_updated_at_replay_parity.test.mjs
  supabase/migrations/tests/schools_level_on_signup.test.mjs
  supabase/migrations/tests/students_minimum_learner_data.test.mjs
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
  supabase/migrations/tests/BP-BLUEPRINT-0464-001.workflow-outcome-admissions.test.mjs
  supabase/migrations/tests/BP-ENROLMENT-CREATE-001.test.mjs
  supabase/migrations/tests/FR-002.accounting-policy-versions.test.mjs
  supabase/migrations/tests/FR-006.return-to-service.test.mjs
  supabase/migrations/tests/FR-017.append-only-history.test.mjs
  supabase/migrations/tests/academic_effect_intents.test.mjs
  supabase/migrations/tests/activity_versioned_records.test.mjs
  supabase/migrations/tests/admission_aggregates.test.mjs
  supabase/migrations/tests/admission_capacity_reservations.test.mjs
  supabase/migrations/tests/admission_corrections.test.mjs
  supabase/migrations/tests/admission_decisions.test.mjs
  supabase/migrations/tests/admission_evidence_items.test.mjs
  supabase/migrations/tests/admission_evidence_requests.test.mjs
  supabase/migrations/tests/admission_leads.test.mjs
  supabase/migrations/tests/admission_offer_expiry.test.mjs
  supabase/migrations/tests/admission_offers.test.mjs
  supabase/migrations/tests/admission_outbox.test.mjs
  supabase/migrations/tests/admission_reviews.test.mjs
  supabase/migrations/tests/alumni_contribution_families.test.mjs
  supabase/migrations/tests/alumni_inkind_finance_migrations.test.mjs
  supabase/migrations/tests/analytics_collection_policy_withdrawal.test.mjs
  supabase/migrations/tests/assessment_policy_definition_versions.test.mjs
  supabase/migrations/tests/assessments_max_marks_exact.test.mjs
  supabase/migrations/tests/asset_acquisitions.test.mjs
  supabase/migrations/tests/asset_custody_handover.test.mjs
  supabase/migrations/tests/asset_ownership_transaction.test.mjs
  supabase/migrations/tests/asset_policy_versions.test.mjs
  supabase/migrations/tests/boarding_effect_occupancy.test.mjs
  supabase/migrations/tests/boarding_occupancy_observations.test.mjs
  supabase/migrations/tests/boarding_placement_leave_policy.test.mjs
  supabase/migrations/tests/boarding_recipient_status.test.mjs
  supabase/migrations/tests/boarding_roll_call.test.mjs
  supabase/migrations/tests/boarding_welfare_assignments.test.mjs
  supabase/migrations/tests/clinic_visit_clinical_items.test.mjs
  supabase/migrations/tests/clinic_visit_erasure_restriction.test.mjs
  supabase/migrations/tests/clinic_visit_erasure_restriction_verification.test.mjs
  supabase/migrations/tests/clinic_visit_restriction_full_freeze.test.mjs
  supabase/migrations/tests/conduct_allegation_intake.test.mjs
  supabase/migrations/tests/conduct_case_facts.test.mjs
  supabase/migrations/tests/conduct_hearing_receipts.test.mjs
  supabase/migrations/tests/conduct_protective_measures.test.mjs
  supabase/migrations/tests/conduct_purpose_grants.test.mjs
  supabase/migrations/tests/counseling_case_notes.test.mjs
  supabase/migrations/tests/counseling_case_open_reassign.test.mjs
  supabase/migrations/tests/counseling_disclosure.test.mjs
  supabase/migrations/tests/counseling_disclosure_recipient.test.mjs
  supabase/migrations/tests/counseling_policy_publish.test.mjs
  supabase/migrations/tests/counseling_referral_learner_fk.test.mjs
  supabase/migrations/tests/counseling_support_plan.test.mjs
  supabase/migrations/tests/employment_appeal_history.test.mjs
  supabase/migrations/tests/employment_appeals_restorations.test.mjs
  supabase/migrations/tests/employment_case_roles.test.mjs
  supabase/migrations/tests/employment_complaint_case_states.test.mjs
  supabase/migrations/tests/employment_complaint_intake.test.mjs
  supabase/migrations/tests/employment_decisions.test.mjs
  supabase/migrations/tests/employment_exit_custody_items.test.mjs
  supabase/migrations/tests/employment_findings.test.mjs
  supabase/migrations/tests/employment_investigation_completion.test.mjs
  supabase/migrations/tests/employment_investigations.test.mjs
  supabase/migrations/tests/employment_protected_transitions.test.mjs
  supabase/migrations/tests/employment_redundancy_proposals.test.mjs
  supabase/migrations/tests/employment_restoration_remedies.test.mjs
  supabase/migrations/tests/employment_safeguarding_reports.test.mjs
  supabase/migrations/tests/employment_transfers.test.mjs
  supabase/migrations/tests/f10_native_revocation_capability.test.mjs
  supabase/migrations/tests/f62_sc_003_single_leaf.test.mjs
  supabase/migrations/tests/fr003_grading_scale_versions.test.mjs
  supabase/migrations/tests/fr005_result_mappings.test.mjs
  supabase/migrations/tests/fr009_gpa_projections.test.mjs
  supabase/migrations/tests/fr014_transcript_label_records.test.mjs
  supabase/migrations/tests/fr016_attendance_leaf_scope.test.mjs
  supabase/migrations/tests/fr016_transcript_disclosure_grants.test.mjs
  supabase/migrations/tests/fr021_transcript_award_rules.test.mjs
  supabase/migrations/tests/fr022_award_correction_link.test.mjs
  supabase/migrations/tests/fr023_academic_standing_decisions.test.mjs
  supabase/migrations/tests/fr024_support_grants.test.mjs
  supabase/migrations/tests/fr028_academic_standing_appeals.test.mjs
  supabase/migrations/tests/fr_007_risk_alerts_to_support_cues.test.mjs
  supabase/migrations/tests/grade_assessment_target_expand.test.mjs
  supabase/migrations/tests/inventory_maintenance_school_scope.test.mjs
  supabase/migrations/tests/ledger_refund_destination.test.mjs
  supabase/migrations/tests/library_custody_append_only.test.mjs
  supabase/migrations/tests/library_fine_obligations.test.mjs
  supabase/migrations/tests/library_titles_backfill.test.mjs
  supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs
  supabase/migrations/tests/lms_assignment_model.test.mjs
  supabase/migrations/tests/lms_content_publication_capability.test.mjs
  supabase/migrations/tests/lms_version_provenance.test.mjs
  supabase/migrations/tests/lms_version_provenance_assignment.test.mjs
  supabase/migrations/tests/maintenance_completion_acceptance.test.mjs
  supabase/migrations/tests/native_session_custody_actor_classes.test.mjs
  supabase/migrations/tests/op_migchk_browser_grant_close.test.mjs
  supabase/migrations/tests/op_rls_close_classification.test.mjs
  supabase/migrations/tests/recruitment_schema.test.mjs
  supabase/migrations/tests/report_projection_attendance_daily_version.test.mjs
  supabase/migrations/tests/release_authority_boot_installations.test.mjs
  supabase/migrations/tests/report_projection_attendance_daily_version.test.mjs
  supabase/migrations/tests/research_data_grant_lifetime.test.mjs
  supabase/migrations/tests/research_grant_issue_capability.test.mjs
  supabase/migrations/tests/restore_note_dependencies.test.mjs
  supabase/migrations/tests/scoped_access_path_indexes.test.mjs
  supabase/migrations/tests/stock_ledger.test.mjs
  supabase/migrations/tests/stock_opening_balance.test.mjs
  supabase/migrations/tests/timetable_versions.test.mjs
  supabase/migrations/tests/transcript_request_school_scope.test.mjs
  supabase/migrations/tests/exam_timetable_slots_school_scope.test.mjs
  supabase/migrations/tests/whole_chain_prisma_parity.test.mjs
  supabase/migrations/tests/invitation_setup_claim_lineage.test.mjs
  supabase/migrations/tests/aid_award_sponsorship_revocations.test.mjs
  supabase/migrations/tests/BP-ACADEMIC-SUBJECT-001.effective-dates.test.mjs
  supabase/migrations/tests/learner_onboard_intents.test.mjs
  supabase/migrations/tests/learner_batch_placement_optional.test.mjs
  supabase/migrations/tests/separate_enrolment_batch.test.mjs
  supabase/migrations/tests/learner_batch_committed_effect_by_kind.test.mjs
  supabase/migrations/tests/native_session_custody_tenant_scope.test.mjs
  supabase/migrations/tests/native_session_custody_tenant_move.test.mjs
  supabase/migrations/tests/aid_award_sponsorships.test.mjs
  supabase/migrations/tests/finance_plan_referrals.test.mjs
  supabase/migrations/tests/r124_usage_counter_current_value.test.mjs
  supabase/migrations/tests/preflight_g3_4_academic.test.mjs
  supabase/migrations/tests/preflight_g3_4_finance.test.mjs
  supabase/migrations/tests/preflight_g3_4_identity_platform.test.mjs
  supabase/migrations/tests/retire_legacy_mfa_backup_codes.test.mjs
  supabase/migrations/tests/w013_batch_operations_organization_scope.test.mjs
)

shopt -s nullglob
migration_files=(supabase/migrations/tests/*.test.mjs)
shopt -u nullglob

portable_migration_files=()
for migration_file in "${migration_files[@]}"; do
  case "$migration_file" in
    "$R124_FINANCE_PGLITE_FILE"|"$R124_SCHOOL_SCOPE_PGLITE_FILE"|"$R124_FINANCE_POSTGRES_FILE"|"$R124_SCHOOL_SCOPE_POSTGRES_FILE"|"$R124_BULK_IMPORT_POSTGRES_FILE"|"$PAYMENT_REVERSAL_RACE_POSTGRES_FILE"|"$AID_HEADROOM_POSTGRES_FILE"|"$BPA_TRANSPORT_POSTGRES_FILE") ;;
    *) portable_migration_files+=("$migration_file") ;;
  esac
done

missing_files=()
for required_file in "${REQUIRED_MIGRATION_FILES[@]}"; do
  if [ ! -f "$required_file" ]; then
    missing_files+=("$required_file")
  fi
done

portable_output=""
portable_status=1
if [ "${#portable_migration_files[@]}" -gt 0 ]; then
  # Each file may own several WASM PostgreSQL engines. Keep discovery complete
  # without letting CPU-count-based fanout exhaust a shared worker's memory.
  portable_output=$(node --test --test-concurrency=2 --test-reporter=tap "${portable_migration_files[@]}" 2>&1)
  portable_status=$?
fi

portable_tests=$(printf '%s\n' "$portable_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
portable_passes=$(printf '%s\n' "$portable_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
portable_tests=${portable_tests:-0}
portable_passes=${portable_passes:-0}

# INV-MONEY-015 and INV-VERIFY-002: keep the R124 finance predicate suite on
# an explicit floor. Leaving it inside only the aggregate floor would let
# exact-money/relationship proofs disappear while unrelated suites subsidised
# the aggregate count.
r124_pglite_output=""
r124_pglite_status=1
if [ -f "$R124_FINANCE_PGLITE_FILE" ]; then
  r124_pglite_output=$(node --test --test-reporter=tap \
    "$R124_FINANCE_PGLITE_FILE" 2>&1)
  r124_pglite_status=$?
fi
r124_pglite_tests=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
r124_pglite_passes=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
r124_pglite_skipped=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# skipped [0-9]+$/ {print $3}' | tail -1)
r124_pglite_todo=$(printf '%s\n' "$r124_pglite_output" \
  | awk '/^# todo [0-9]+$/ {print $3}' | tail -1)
r124_pglite_tests=${r124_pglite_tests:-0}
r124_pglite_passes=${r124_pglite_passes:-0}
r124_pglite_skipped=${r124_pglite_skipped:-0}
r124_pglite_todo=${r124_pglite_todo:-0}

# INV-TENANCY-009 and INV-VERIFY-002: keep the portable school-topology proof
# on its own literal invocation and floor. This makes both execution
# traceability and suite shrinkage independently falsifiable.
r124_school_pglite_output=$(node --test --test-reporter=tap \
  supabase/migrations/tests/r124_school_authorization_scope.test.mjs 2>&1)
r124_school_pglite_status=$?
r124_school_pglite_tests=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# tests [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_passes=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# pass [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_skipped=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# skipped [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_todo=$(printf '%s\n' "$r124_school_pglite_output" \
  | awk '/^# todo [0-9]+$/ {print $3}' | tail -1)
r124_school_pglite_tests=${r124_school_pglite_tests:-0}
r124_school_pglite_passes=${r124_school_pglite_passes:-0}
r124_school_pglite_skipped=${r124_school_pglite_skipped:-0}
r124_school_pglite_todo=${r124_school_pglite_todo:-0}

migration_tests=$((portable_tests + r124_pglite_tests + r124_school_pglite_tests))
migration_passes=$((portable_passes + r124_pglite_passes + r124_school_pglite_passes))

# INV-CONC-001/036/037, INV-TENANCY-009 and INV-VERIFY-001/008/014: real PostgreSQL
# proofs are mandatory. The runner provisions and destroys PostgreSQL 17
# itself; no caller-supplied URL and no environment-dependent skip are
# accepted. Finance, school-scope, bulk-import and transport-custody cases use
# distinct databases.
postgres_selftest_output=$(bash \
  scripts/run-r124-finance-postgres-regression.sh --selftest 2>&1)
postgres_selftest_status=$?
postgres_output=""
postgres_status=1
if [ "$postgres_selftest_status" -eq 0 ]; then
  postgres_output=$(bash scripts/run-r124-finance-postgres-regression.sh 2>&1)
  postgres_status=$?
fi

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
if [ "$portable_status" -ne 0 ]; then
  echo "FAIL: portable migration test process exited $portable_status"
  printf '%s\n' "$portable_output"
  failed=1
fi
if [ "$portable_tests" -lt "$MINIMUM_PORTABLE_MIGRATION_TESTS" ]; then
  echo "FAIL: discovered $portable_tests portable migration tests; minimum is $MINIMUM_PORTABLE_MIGRATION_TESTS"
  failed=1
fi
if [ "$portable_passes" -ne "$portable_tests" ]; then
  echo "FAIL: only $portable_passes/$portable_tests portable migration tests passed"
  failed=1
fi
if [ "$r124_pglite_status" -ne 0 ]; then
  echo "FAIL: R124 finance PGlite suite exited $r124_pglite_status"
  printf '%s\n' "$r124_pglite_output"
  failed=1
fi
if [ "$r124_pglite_tests" -lt "$MINIMUM_R124_FINANCE_PGLITE_TESTS" ]; then
  echo "FAIL: discovered $r124_pglite_tests R124 finance PGlite tests; minimum is $MINIMUM_R124_FINANCE_PGLITE_TESTS"
  failed=1
fi
if [ "$r124_pglite_passes" -ne "$r124_pglite_tests" ] \
    || [ "$r124_pglite_skipped" -ne 0 ] \
    || [ "$r124_pglite_todo" -ne 0 ]; then
  echo "FAIL: R124 finance PGlite suite is incomplete ($r124_pglite_passes/$r124_pglite_tests passed, $r124_pglite_skipped skipped, $r124_pglite_todo todo)"
  failed=1
fi
if [ "$r124_school_pglite_status" -ne 0 ]; then
  echo "FAIL: R124 school-scope PGlite suite exited $r124_school_pglite_status"
  printf '%s\n' "$r124_school_pglite_output"
  failed=1
fi
if [ "$r124_school_pglite_tests" -lt "$MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS" ]; then
  echo "FAIL: discovered $r124_school_pglite_tests R124 school-scope PGlite tests; minimum is $MINIMUM_R124_SCHOOL_SCOPE_PGLITE_TESTS"
  failed=1
fi
if [ "$r124_school_pglite_passes" -ne "$r124_school_pglite_tests" ] \
    || [ "$r124_school_pglite_skipped" -ne 0 ] \
    || [ "$r124_school_pglite_todo" -ne 0 ]; then
  echo "FAIL: R124 school-scope PGlite suite is incomplete ($r124_school_pglite_passes/$r124_school_pglite_tests passed, $r124_school_pglite_skipped skipped, $r124_school_pglite_todo todo)"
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
if [ "$postgres_selftest_status" -ne 0 ]; then
  echo "FAIL: real-PostgreSQL runner selftest exited $postgres_selftest_status"
  printf '%s\n' "$postgres_selftest_output"
  failed=1
fi
if [ "$postgres_status" -ne 0 ]; then
  echo "FAIL: mandatory real-PostgreSQL finance/school-scope proof exited $postgres_status"
  printf '%s\n' "$postgres_output"
  failed=1
fi

if [ "$failed" -ne 0 ]; then
  exit 1
fi

printf '%s\n' "$postgres_selftest_output"
printf '%s\n' "$postgres_output"
echo "PASS: migration regressions (${#migration_files[@]} files, $migration_passes/$migration_tests portable/PGlite tests; real PostgreSQL separately floored)"
