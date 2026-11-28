-- INV-TENANCY-030 (feature 14 FR-015), gate [73]: append-only guards for twelve
-- history tables, and the last scoped access-path index (FR-007).
--
-- docs/evidence/gate73-part3-history-classification-20261126.md classifies these
-- twelve tables as HISTORY: their specifications call them results, decisions,
-- receipts or events of record, and no backend, SQL-function, Edge Function,
-- seed or test path updates or deletes their rows
-- (docs/evidence/gate73-part4-history-state-20261126.md re-checks every path).
--
-- Pattern: exactly the one feature 14 uses for its own history tables
-- (20261110124419_14_domain_persistence.sql, e.g. tenant_config_versions): a
-- BEFORE UPDATE OR DELETE ... FOR EACH ROW trigger named <table>_append_only
-- that runs public.bp_domain_persistence_append_only_guard(), which raises
-- 'domain_persistence.append_only' with ERRCODE check_violation. The function
-- is reused unchanged; no function is created or replaced here. There is no
-- bypass: no session setting, no trigger-depth or missing-parent exemption.
--
-- Consequence, the same as feature 14's: a hard DELETE of a tenants or
-- organizations row that would cascade into an existing row of one of these
-- tables now fails with check_violation, and nothing is deleted. Six of the
-- tables cascade from tenants (activity_results,
-- alumni_regulator_correction_receipts, asset_receipts, assignment_result_reads,
-- finance_payment_dispute_events, webhook_mutation_intents) and three of those
-- also from organizations (activity_results,
-- alumni_regulator_correction_receipts, webhook_mutation_intents). No
-- sanctioned path hard-deletes a tenant or organization that holds such rows:
-- tenant decommission is a status flip, and the feature 36 deletion-plan
-- executor has no store adapter bound. A future erasure path needs its own
-- reviewed design. TRUNCATE is not guarded here (feature 14 guards TRUNCATE only
-- on tenant_lifecycle_transitions).
--
-- Static statements only: no DO block and no dynamic SQL. Every trigger is
-- dropped if it exists before it is created, and the index is
-- CREATE INDEX IF NOT EXISTS, so a second application is a no-op.
--
-- Forward recovery: nothing here changes a row, column, policy or grant. To
-- revert, a new migration runs DROP TRIGGER IF EXISTS <table>_append_only ON
-- public.<table> for the twelve tables below and DROP INDEX IF EXISTS
-- public.organizations_type_backup_20261117_tenant_org_idx; that restores the
-- previous schema exactly and loses no data.
BEGIN;

DROP TRIGGER IF EXISTS activity_results_append_only ON public.activity_results;
CREATE TRIGGER activity_results_append_only
  BEFORE UPDATE OR DELETE ON public.activity_results
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS alumni_regulator_correction_receipts_append_only ON public.alumni_regulator_correction_receipts;
CREATE TRIGGER alumni_regulator_correction_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_regulator_correction_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS asset_receipts_append_only ON public.asset_receipts;
CREATE TRIGGER asset_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.asset_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS assignment_result_reads_append_only ON public.assignment_result_reads;
CREATE TRIGGER assignment_result_reads_append_only
  BEFORE UPDATE OR DELETE ON public.assignment_result_reads
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS export_disclosure_receipts_append_only ON public.export_disclosure_receipts;
CREATE TRIGGER export_disclosure_receipts_append_only
  BEFORE UPDATE OR DELETE ON public.export_disclosure_receipts
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS finance_payment_dispute_events_append_only ON public.finance_payment_dispute_events;
CREATE TRIGGER finance_payment_dispute_events_append_only
  BEFORE UPDATE OR DELETE ON public.finance_payment_dispute_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS grade_conflicts_append_only ON public.grade_conflicts;
CREATE TRIGGER grade_conflicts_append_only
  BEFORE UPDATE OR DELETE ON public.grade_conflicts
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS grade_reviews_append_only ON public.grade_reviews;
CREATE TRIGGER grade_reviews_append_only
  BEFORE UPDATE OR DELETE ON public.grade_reviews
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS university_exam_mark_entries_append_only ON public.university_exam_mark_entries;
CREATE TRIGGER university_exam_mark_entries_append_only
  BEFORE UPDATE OR DELETE ON public.university_exam_mark_entries
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS university_exam_result_approvals_append_only ON public.university_exam_result_approvals;
CREATE TRIGGER university_exam_result_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.university_exam_result_approvals
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS university_exam_result_decisions_append_only ON public.university_exam_result_decisions;
CREATE TRIGGER university_exam_result_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.university_exam_result_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

DROP TRIGGER IF EXISTS webhook_mutation_intents_append_only ON public.webhook_mutation_intents;
CREATE TRIGGER webhook_mutation_intents_append_only
  BEFORE UPDATE OR DELETE ON public.webhook_mutation_intents
  FOR EACH ROW EXECUTE FUNCTION public.bp_domain_persistence_append_only_guard();

-- FR-007: the backup copy made by 20261117180000_organization_leaf_type_check.sql
-- gets its (tenant_id, organization_id) access path. Additive; dropping the
-- backup table is a separate launch decision.
CREATE INDEX IF NOT EXISTS organizations_type_backup_20261117_tenant_org_idx
  ON public.organizations_type_backup_20261117 (tenant_id, organization_id);

COMMIT;
