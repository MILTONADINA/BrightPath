-- ============================================================================
-- Migration: work-and-leave scope-pinned references, round 45 (feature 43, BPA-WORK-AND-LEAVE)
-- Date: 2026-10-22
--
-- Additive on top of 20261018050000..050400 (all unapplied on this branch).
-- A composite foreign key that pins only (tenant_id, id) lets a same-tenant row
-- point at another employee's, another leaf's or another request's row. Each
-- reference below is replaced by one that also pins what the child shares with
-- its parent, so a writer that bypasses the API still cannot cross them:
--   * employment_term_versions prior / corrects / superseded-by: same leaf and employee
--   * employment_notice_acknowledgements.term_version_id: same leaf and employee
--   * work_schedule_versions.prior_version_id: same leaf and employee
--   * timesheet_versions.prior_version_id: same timesheet, leaf and employee
--   * leave_decisions.leave_request_version_id: the version of THE SAME request
--   * leave_balance_ledger.policy_version_id: a policy version of the same leaf
--   * performance_assessment_versions.criteria_version_id: criteria of the same leaf
-- Existing rows (none are applied anywhere) are validated when the key is added.
--
-- Rollback (reversible; data is not touched). Each replaced key returns to its
-- tenant-only form:
--   ALTER TABLE public.employment_term_versions
--     DROP CONSTRAINT IF EXISTS employment_term_versions_prior_version_id_fk,
--     DROP CONSTRAINT IF EXISTS employment_term_versions_corrects_version_id_fk,
--     DROP CONSTRAINT IF EXISTS employment_term_versions_superseded_by_id_fk;
--   ALTER TABLE public.employment_term_versions ADD CONSTRAINT employment_term_versions_prior_version_id_fk
--     FOREIGN KEY (tenant_id, prior_version_id) REFERENCES public.employment_term_versions (tenant_id, id);
--   (likewise corrects_version_id, and superseded_by_id with DEFERRABLE INITIALLY DEFERRED)
--   ALTER TABLE public.employment_notice_acknowledgements DROP CONSTRAINT IF EXISTS employment_notice_acknowledgements_term_version_id_fk;
--   ALTER TABLE public.work_schedule_versions DROP CONSTRAINT IF EXISTS work_schedule_versions_prior_version_id_fk;
--   ALTER TABLE public.timesheet_versions DROP CONSTRAINT IF EXISTS timesheet_versions_prior_version_id_fk;
--   ALTER TABLE public.leave_decisions DROP CONSTRAINT IF EXISTS leave_decisions_leave_request_version_id_fk;
--   ALTER TABLE public.leave_balance_ledger DROP CONSTRAINT IF EXISTS leave_balance_ledger_policy_version_id_fk;
--   ALTER TABLE public.performance_assessment_versions DROP CONSTRAINT IF EXISTS performance_assessment_versions_criteria_version_id_fk;
--   then re-add each as FOREIGN KEY (tenant_id, <column>) REFERENCES <parent> (tenant_id, id),
--   and drop the *_scope_uq / *_chain_uq / *_request_scope_uq keys added here.
-- ============================================================================

-- Add a unique key once.
CREATE OR REPLACE FUNCTION pg_temp.wl_add_unique(tbl regclass, cname text, cols text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = cname AND conrelid = tbl) THEN
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I UNIQUE (%s)', tbl, cname, cols);
  END IF;
END;
$$;

-- Replace a foreign key with a scope-pinned one, once. The new key is recognised
-- by its column list, so applying this file twice changes nothing.
CREATE OR REPLACE FUNCTION pg_temp.wl_repin_fk(
  tbl regclass, cname text, child_cols text, parent regclass, parent_cols text, deferrable_fk boolean DEFAULT false
) RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  existing_cols integer;
BEGIN
  SELECT cardinality(conkey) INTO existing_cols
    FROM pg_constraint WHERE conname = cname AND conrelid = tbl;
  IF existing_cols = array_length(string_to_array(child_cols, ','), 1) THEN
    RETURN;
  END IF;
  IF existing_cols IS NOT NULL THEN
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', tbl, cname);
  END IF;
  EXECUTE format(
    'ALTER TABLE %s ADD CONSTRAINT %I FOREIGN KEY (%s) REFERENCES %s (%s)%s',
    tbl, cname, child_cols, parent, parent_cols,
    CASE WHEN deferrable_fk THEN ' DEFERRABLE INITIALLY DEFERRED' ELSE '' END
  );
END;
$$;

-- 1. employment terms: prior / corrects / superseded-by stay with the employee and leaf
SELECT pg_temp.wl_add_unique('public.employment_term_versions', 'employment_term_versions_scope_uq',
  'tenant_id, id, organization_id, staff_id');
SELECT pg_temp.wl_repin_fk('public.employment_term_versions', 'employment_term_versions_prior_version_id_fk',
  'tenant_id, prior_version_id, organization_id, staff_id',
  'public.employment_term_versions', 'tenant_id, id, organization_id, staff_id');
SELECT pg_temp.wl_repin_fk('public.employment_term_versions', 'employment_term_versions_corrects_version_id_fk',
  'tenant_id, corrects_version_id, organization_id, staff_id',
  'public.employment_term_versions', 'tenant_id, id, organization_id, staff_id');
SELECT pg_temp.wl_repin_fk('public.employment_term_versions', 'employment_term_versions_superseded_by_id_fk',
  'tenant_id, superseded_by_id, organization_id, staff_id',
  'public.employment_term_versions', 'tenant_id, id, organization_id, staff_id', true);

-- 2. notice acknowledgements name a term version of the same employee and leaf
SELECT pg_temp.wl_repin_fk('public.employment_notice_acknowledgements', 'employment_notice_acknowledgements_term_version_id_fk',
  'tenant_id, term_version_id, organization_id, staff_id',
  'public.employment_term_versions', 'tenant_id, id, organization_id, staff_id');

-- 3. schedules
SELECT pg_temp.wl_add_unique('public.work_schedule_versions', 'work_schedule_versions_scope_uq',
  'tenant_id, id, organization_id, staff_id');
SELECT pg_temp.wl_repin_fk('public.work_schedule_versions', 'work_schedule_versions_prior_version_id_fk',
  'tenant_id, prior_version_id, organization_id, staff_id',
  'public.work_schedule_versions', 'tenant_id, id, organization_id, staff_id');

-- 4. timesheets: a prior version is of the same timesheet
SELECT pg_temp.wl_add_unique('public.timesheet_versions', 'timesheet_versions_chain_uq',
  'tenant_id, id, timesheet_id, organization_id, staff_id');
SELECT pg_temp.wl_repin_fk('public.timesheet_versions', 'timesheet_versions_prior_version_id_fk',
  'tenant_id, prior_version_id, timesheet_id, organization_id, staff_id',
  'public.timesheet_versions', 'tenant_id, id, timesheet_id, organization_id, staff_id');

-- 5. a decision belongs to a version of its own request
SELECT pg_temp.wl_add_unique('public.leave_request_versions', 'leave_request_versions_request_scope_uq',
  'tenant_id, id, leave_request_id, organization_id, staff_id');
SELECT pg_temp.wl_repin_fk('public.leave_decisions', 'leave_decisions_leave_request_version_id_fk',
  'tenant_id, leave_request_version_id, leave_request_id, organization_id, staff_id',
  'public.leave_request_versions', 'tenant_id, id, leave_request_id, organization_id, staff_id');

-- 6. ledger policy version and assessment criteria version are of the same leaf
SELECT pg_temp.wl_add_unique('public.leave_policy_versions', 'leave_policy_versions_scope_uq',
  'tenant_id, id, organization_id');
SELECT pg_temp.wl_repin_fk('public.leave_balance_ledger', 'leave_balance_ledger_policy_version_id_fk',
  'tenant_id, policy_version_id, organization_id',
  'public.leave_policy_versions', 'tenant_id, id, organization_id');
SELECT pg_temp.wl_add_unique('public.performance_criteria_versions', 'performance_criteria_versions_scope_uq',
  'tenant_id, id, organization_id');
SELECT pg_temp.wl_repin_fk('public.performance_assessment_versions', 'performance_assessment_versions_criteria_version_id_fk',
  'tenant_id, criteria_version_id, organization_id',
  'public.performance_criteria_versions', 'tenant_id, id, organization_id');
