-- INV-TENANCY-030 (feature 14 FR-015), gate [73]: TRUNCATE is refused on every
-- append-only history table.
--
-- TRUNCATE fires no row trigger, so a BEFORE UPDATE OR DELETE ... FOR EACH ROW
-- guard does not stop it: an append-only table without a statement-level
-- BEFORE TRUNCATE guard can still lose every row at once. The eight guarded
-- history tables already refuse TRUNCATE (20261127010050, 20261127010100,
-- 20261127010200, 20261127010300). This file adds the missing guard to:
--
-- the twelve append-only tables of 20261127010000_history_append_only_guards.sql
-- (CTO decision, gate [73] verifier part 5):
--  activity_results, alumni_regulator_correction_receipts, asset_receipts,
--  assignment_result_reads, export_disclosure_receipts,
--  finance_payment_dispute_events, grade_conflicts, grade_reviews,
--  university_exam_mark_entries, university_exam_result_approvals,
--  university_exam_result_decisions, webhook_mutation_intents.
--
-- the 42 other reviewed history tables that already refuse UPDATE and DELETE
-- with a raising trigger but not TRUNCATE (found when the checker's append-only
-- rule began to require a TRUNCATE guard; their own migrations make them
-- append-only, so the same hole is closed the same way):
--  activity_result_versions, asset_receipt_lines, asset_scan_results,
--  audit_chain_checkpoints, audit_disclosure_receipts, audit_export_snapshots,
--  audit_tombstones, audit_verification_runs, collection_settlements,
--  conduct_hearing_receipts, control_plane_audit_facts, custody_evidence_receipts,
--  enrolment_exits, leave_balance_ledger, ledger_adjustments, ledger_allocations,
--  ledger_correction_decisions, ledger_corrections, ledger_settlements,
--  membership_end_events, payroll_settlements, placement_result_appeals,
--  platform_audit_log, provider_settlements, release_labels, rights_receipts,
--  session_custody_audit_events, system_email_audit, transcript_award_decisions,
--  transcript_award_projections, transcript_award_rules, transcript_custody_records,
--  transcript_delivery_records, transcript_disclosure_grants,
--  transcript_disclosure_policies, transcript_download_capabilities,
--  transcript_fee_obligations, transcript_issuer_key_events, transcript_issuer_keys,
--  transcript_issuer_schemas, transcript_label_records, transcript_request_selections.
--
-- and the two pre-existing (baseline-population) history tables that are
-- append-only by trigger but not against TRUNCATE:
--  attendance_session_marks, audit_logs.
--
-- Pattern: the guarded tables' function pattern - one plpgsql trigger function
-- with SET search_path = '', EXECUTE revoked from PUBLIC, anon and
-- authenticated, raising '<table>.append_only' with ERRCODE check_violation and
-- DETAIL 'truncate_refused' - and one BEFORE TRUNCATE ... FOR EACH STATEMENT
-- trigger <table>_no_truncate per table. Static statements only (no DO block,
-- no EXECUTE). There is no bypass: no session setting or role exemption. A
-- disposable test fixture that must reset these tables does so with
-- session_replication_role = 'replica' (as the finance PostgreSQL proofs do),
-- never through a production path. No backend, Edge Function, seed or SQL
-- function path truncates any of these tables
-- (grep -rn "TRUNCATE" backend/src backend/test supabase scripts, 2026-11-27).
--
-- Forward recovery: additive. The file only adds one function and 56 statement
-- triggers; reverting it is a new migration that drops the 56 triggers and then
-- the function. No row, column or constraint is touched.

BEGIN;

CREATE OR REPLACE FUNCTION public.bp_history_no_truncate_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '%.append_only', TG_TABLE_NAME
    USING ERRCODE = 'check_violation', DETAIL = 'truncate_refused';
END;
$$;

REVOKE ALL ON FUNCTION public.bp_history_no_truncate_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS activity_results_no_truncate ON public.activity_results;
CREATE TRIGGER activity_results_no_truncate
  BEFORE TRUNCATE ON public.activity_results
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS alumni_regulator_correction_receipts_no_truncate ON public.alumni_regulator_correction_receipts;
CREATE TRIGGER alumni_regulator_correction_receipts_no_truncate
  BEFORE TRUNCATE ON public.alumni_regulator_correction_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS asset_receipts_no_truncate ON public.asset_receipts;
CREATE TRIGGER asset_receipts_no_truncate
  BEFORE TRUNCATE ON public.asset_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS assignment_result_reads_no_truncate ON public.assignment_result_reads;
CREATE TRIGGER assignment_result_reads_no_truncate
  BEFORE TRUNCATE ON public.assignment_result_reads
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS export_disclosure_receipts_no_truncate ON public.export_disclosure_receipts;
CREATE TRIGGER export_disclosure_receipts_no_truncate
  BEFORE TRUNCATE ON public.export_disclosure_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS finance_payment_dispute_events_no_truncate ON public.finance_payment_dispute_events;
CREATE TRIGGER finance_payment_dispute_events_no_truncate
  BEFORE TRUNCATE ON public.finance_payment_dispute_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS grade_conflicts_no_truncate ON public.grade_conflicts;
CREATE TRIGGER grade_conflicts_no_truncate
  BEFORE TRUNCATE ON public.grade_conflicts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS grade_reviews_no_truncate ON public.grade_reviews;
CREATE TRIGGER grade_reviews_no_truncate
  BEFORE TRUNCATE ON public.grade_reviews
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS university_exam_mark_entries_no_truncate ON public.university_exam_mark_entries;
CREATE TRIGGER university_exam_mark_entries_no_truncate
  BEFORE TRUNCATE ON public.university_exam_mark_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS university_exam_result_approvals_no_truncate ON public.university_exam_result_approvals;
CREATE TRIGGER university_exam_result_approvals_no_truncate
  BEFORE TRUNCATE ON public.university_exam_result_approvals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS university_exam_result_decisions_no_truncate ON public.university_exam_result_decisions;
CREATE TRIGGER university_exam_result_decisions_no_truncate
  BEFORE TRUNCATE ON public.university_exam_result_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS webhook_mutation_intents_no_truncate ON public.webhook_mutation_intents;
CREATE TRIGGER webhook_mutation_intents_no_truncate
  BEFORE TRUNCATE ON public.webhook_mutation_intents
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS activity_result_versions_no_truncate ON public.activity_result_versions;
CREATE TRIGGER activity_result_versions_no_truncate
  BEFORE TRUNCATE ON public.activity_result_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS asset_receipt_lines_no_truncate ON public.asset_receipt_lines;
CREATE TRIGGER asset_receipt_lines_no_truncate
  BEFORE TRUNCATE ON public.asset_receipt_lines
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS asset_scan_results_no_truncate ON public.asset_scan_results;
CREATE TRIGGER asset_scan_results_no_truncate
  BEFORE TRUNCATE ON public.asset_scan_results
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS audit_chain_checkpoints_no_truncate ON public.audit_chain_checkpoints;
CREATE TRIGGER audit_chain_checkpoints_no_truncate
  BEFORE TRUNCATE ON public.audit_chain_checkpoints
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS audit_disclosure_receipts_no_truncate ON public.audit_disclosure_receipts;
CREATE TRIGGER audit_disclosure_receipts_no_truncate
  BEFORE TRUNCATE ON public.audit_disclosure_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS audit_export_snapshots_no_truncate ON public.audit_export_snapshots;
CREATE TRIGGER audit_export_snapshots_no_truncate
  BEFORE TRUNCATE ON public.audit_export_snapshots
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS audit_tombstones_no_truncate ON public.audit_tombstones;
CREATE TRIGGER audit_tombstones_no_truncate
  BEFORE TRUNCATE ON public.audit_tombstones
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS audit_verification_runs_no_truncate ON public.audit_verification_runs;
CREATE TRIGGER audit_verification_runs_no_truncate
  BEFORE TRUNCATE ON public.audit_verification_runs
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS collection_settlements_no_truncate ON public.collection_settlements;
CREATE TRIGGER collection_settlements_no_truncate
  BEFORE TRUNCATE ON public.collection_settlements
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS conduct_hearing_receipts_no_truncate ON public.conduct_hearing_receipts;
CREATE TRIGGER conduct_hearing_receipts_no_truncate
  BEFORE TRUNCATE ON public.conduct_hearing_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS control_plane_audit_facts_no_truncate ON public.control_plane_audit_facts;
CREATE TRIGGER control_plane_audit_facts_no_truncate
  BEFORE TRUNCATE ON public.control_plane_audit_facts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS custody_evidence_receipts_no_truncate ON public.custody_evidence_receipts;
CREATE TRIGGER custody_evidence_receipts_no_truncate
  BEFORE TRUNCATE ON public.custody_evidence_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS enrolment_exits_no_truncate ON public.enrolment_exits;
CREATE TRIGGER enrolment_exits_no_truncate
  BEFORE TRUNCATE ON public.enrolment_exits
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS leave_balance_ledger_no_truncate ON public.leave_balance_ledger;
CREATE TRIGGER leave_balance_ledger_no_truncate
  BEFORE TRUNCATE ON public.leave_balance_ledger
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS ledger_adjustments_no_truncate ON public.ledger_adjustments;
CREATE TRIGGER ledger_adjustments_no_truncate
  BEFORE TRUNCATE ON public.ledger_adjustments
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS ledger_allocations_no_truncate ON public.ledger_allocations;
CREATE TRIGGER ledger_allocations_no_truncate
  BEFORE TRUNCATE ON public.ledger_allocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS ledger_correction_decisions_no_truncate ON public.ledger_correction_decisions;
CREATE TRIGGER ledger_correction_decisions_no_truncate
  BEFORE TRUNCATE ON public.ledger_correction_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS ledger_corrections_no_truncate ON public.ledger_corrections;
CREATE TRIGGER ledger_corrections_no_truncate
  BEFORE TRUNCATE ON public.ledger_corrections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS ledger_settlements_no_truncate ON public.ledger_settlements;
CREATE TRIGGER ledger_settlements_no_truncate
  BEFORE TRUNCATE ON public.ledger_settlements
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS membership_end_events_no_truncate ON public.membership_end_events;
CREATE TRIGGER membership_end_events_no_truncate
  BEFORE TRUNCATE ON public.membership_end_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS payroll_settlements_no_truncate ON public.payroll_settlements;
CREATE TRIGGER payroll_settlements_no_truncate
  BEFORE TRUNCATE ON public.payroll_settlements
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS placement_result_appeals_no_truncate ON public.placement_result_appeals;
CREATE TRIGGER placement_result_appeals_no_truncate
  BEFORE TRUNCATE ON public.placement_result_appeals
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS platform_audit_log_no_truncate ON public.platform_audit_log;
CREATE TRIGGER platform_audit_log_no_truncate
  BEFORE TRUNCATE ON public.platform_audit_log
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS provider_settlements_no_truncate ON public.provider_settlements;
CREATE TRIGGER provider_settlements_no_truncate
  BEFORE TRUNCATE ON public.provider_settlements
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS release_labels_no_truncate ON public.release_labels;
CREATE TRIGGER release_labels_no_truncate
  BEFORE TRUNCATE ON public.release_labels
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS rights_receipts_no_truncate ON public.rights_receipts;
CREATE TRIGGER rights_receipts_no_truncate
  BEFORE TRUNCATE ON public.rights_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS session_custody_audit_events_no_truncate ON public.session_custody_audit_events;
CREATE TRIGGER session_custody_audit_events_no_truncate
  BEFORE TRUNCATE ON public.session_custody_audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS system_email_audit_no_truncate ON public.system_email_audit;
CREATE TRIGGER system_email_audit_no_truncate
  BEFORE TRUNCATE ON public.system_email_audit
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_award_decisions_no_truncate ON public.transcript_award_decisions;
CREATE TRIGGER transcript_award_decisions_no_truncate
  BEFORE TRUNCATE ON public.transcript_award_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_award_projections_no_truncate ON public.transcript_award_projections;
CREATE TRIGGER transcript_award_projections_no_truncate
  BEFORE TRUNCATE ON public.transcript_award_projections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_award_rules_no_truncate ON public.transcript_award_rules;
CREATE TRIGGER transcript_award_rules_no_truncate
  BEFORE TRUNCATE ON public.transcript_award_rules
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_custody_records_no_truncate ON public.transcript_custody_records;
CREATE TRIGGER transcript_custody_records_no_truncate
  BEFORE TRUNCATE ON public.transcript_custody_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_delivery_records_no_truncate ON public.transcript_delivery_records;
CREATE TRIGGER transcript_delivery_records_no_truncate
  BEFORE TRUNCATE ON public.transcript_delivery_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_disclosure_grants_no_truncate ON public.transcript_disclosure_grants;
CREATE TRIGGER transcript_disclosure_grants_no_truncate
  BEFORE TRUNCATE ON public.transcript_disclosure_grants
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_disclosure_policies_no_truncate ON public.transcript_disclosure_policies;
CREATE TRIGGER transcript_disclosure_policies_no_truncate
  BEFORE TRUNCATE ON public.transcript_disclosure_policies
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_download_capabilities_no_truncate ON public.transcript_download_capabilities;
CREATE TRIGGER transcript_download_capabilities_no_truncate
  BEFORE TRUNCATE ON public.transcript_download_capabilities
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_fee_obligations_no_truncate ON public.transcript_fee_obligations;
CREATE TRIGGER transcript_fee_obligations_no_truncate
  BEFORE TRUNCATE ON public.transcript_fee_obligations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_issuer_key_events_no_truncate ON public.transcript_issuer_key_events;
CREATE TRIGGER transcript_issuer_key_events_no_truncate
  BEFORE TRUNCATE ON public.transcript_issuer_key_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_issuer_keys_no_truncate ON public.transcript_issuer_keys;
CREATE TRIGGER transcript_issuer_keys_no_truncate
  BEFORE TRUNCATE ON public.transcript_issuer_keys
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_issuer_schemas_no_truncate ON public.transcript_issuer_schemas;
CREATE TRIGGER transcript_issuer_schemas_no_truncate
  BEFORE TRUNCATE ON public.transcript_issuer_schemas
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_label_records_no_truncate ON public.transcript_label_records;
CREATE TRIGGER transcript_label_records_no_truncate
  BEFORE TRUNCATE ON public.transcript_label_records
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS transcript_request_selections_no_truncate ON public.transcript_request_selections;
CREATE TRIGGER transcript_request_selections_no_truncate
  BEFORE TRUNCATE ON public.transcript_request_selections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS attendance_session_marks_no_truncate ON public.attendance_session_marks;
CREATE TRIGGER attendance_session_marks_no_truncate
  BEFORE TRUNCATE ON public.attendance_session_marks
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

DROP TRIGGER IF EXISTS audit_logs_no_truncate ON public.audit_logs;
CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON public.audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_history_no_truncate_guard();

COMMIT;
