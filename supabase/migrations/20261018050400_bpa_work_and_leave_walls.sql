-- ============================================================================
-- Migration: work-and-leave integrity walls, round 44 (feature 43, BPA-WORK-AND-LEAVE)
-- Date: 2026-10-20
--
-- Additive on top of 20261018050000..050300 (all unapplied on this branch).
--   1. A payroll adjustment names an input of the SAME employee, leaf, cohort and
--      source kind (the old foreign key pinned only the tenant), and a source
--      version enters payroll once whether it arrives as a base input or as an
--      adjustment (the old partial indexes exempted every adjustment).
--   2. The current-leaf guard also covers staff_leave_requests, leave_evidence
--      and the ledger entries that are not tied to a request version (ACCRUAL,
--      ADJUSTMENT, EXPIRY, OPENING_LEGACY). DEBIT/REFUND rows stay pinned to
--      their request's leaf by the composite foreign key, so a refund after a
--      transfer still lands on the school that was debited.
--   3. A ledger DEBIT/REFUND carries the leave type of the request version it
--      belongs to.
--   4. A decision's approved days agree with the requested days: APPROVED grants
--      exactly what was asked, PARTIAL grants strictly less.
--   5. payroll_cohorts: only OPEN -> FROZEN (setting frozen_at) may change.
--   6. Publishing a schedule draft (DRAFT -> PUBLISHED) is refused once the
--      employee has left the draft's leaf; the staff row is locked FOR SHARE, so
--      a concurrent transfer waits for the publish, or the publish sees it.
--
-- Rollback (reversible; data is not touched):
--   DROP TRIGGER IF EXISTS staff_leave_requests_leaf_guard ON public.staff_leave_requests;
--   DROP TRIGGER IF EXISTS leave_evidence_leaf_guard ON public.leave_evidence;
--   DROP TRIGGER IF EXISTS leave_balance_ledger_leaf_guard ON public.leave_balance_ledger;
--   DROP TRIGGER IF EXISTS leave_balance_ledger_type_guard ON public.leave_balance_ledger;
--   DROP TRIGGER IF EXISTS leave_decisions_days_guard ON public.leave_decisions;
--   DROP TRIGGER IF EXISTS payroll_cohorts_guard ON public.payroll_cohorts;
--   DROP TRIGGER IF EXISTS work_schedule_versions_publish_leaf_guard ON public.work_schedule_versions;
--   DROP FUNCTION IF EXISTS public.wl_publish_leaf_guard();
--   DROP FUNCTION IF EXISTS public.wl_ledger_type_guard();
--   DROP FUNCTION IF EXISTS public.wl_decision_days_guard();
--   DROP FUNCTION IF EXISTS public.wl_cohort_guard();
--   ALTER TABLE public.payroll_time_inputs DROP CONSTRAINT IF EXISTS payroll_time_inputs_adjusts_scope_fk;
--   ALTER TABLE public.payroll_time_inputs DROP CONSTRAINT IF EXISTS payroll_time_inputs_scope_kind_uq;
--   DROP INDEX IF EXISTS public.payroll_time_inputs_source_timesheet_once_uq;
--   DROP INDEX IF EXISTS public.payroll_time_inputs_source_leave_once_uq;
--   -- then re-create the two 050300 partial indexes if they are wanted back.
-- ============================================================================

-- 1. payroll adjustments -----------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'payroll_time_inputs_scope_kind_uq'
       AND conrelid = 'public.payroll_time_inputs'::regclass
  ) THEN
    ALTER TABLE public.payroll_time_inputs
      ADD CONSTRAINT payroll_time_inputs_scope_kind_uq
      UNIQUE (tenant_id, id, organization_id, cohort_id, staff_id, source_kind);
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'payroll_time_inputs_adjusts_scope_fk'
       AND conrelid = 'public.payroll_time_inputs'::regclass
  ) THEN
    ALTER TABLE public.payroll_time_inputs
      ADD CONSTRAINT payroll_time_inputs_adjusts_scope_fk
      FOREIGN KEY (tenant_id, adjusts_id, organization_id, cohort_id, staff_id, source_kind)
      REFERENCES public.payroll_time_inputs (tenant_id, id, organization_id, cohort_id, staff_id, source_kind);
  END IF;
END $$;

DROP INDEX IF EXISTS public.payroll_time_inputs_one_timesheet_source_uq;
DROP INDEX IF EXISTS public.payroll_time_inputs_one_leave_source_uq;
CREATE UNIQUE INDEX IF NOT EXISTS payroll_time_inputs_source_timesheet_once_uq
  ON public.payroll_time_inputs (tenant_id, source_timesheet_version_id)
  WHERE source_timesheet_version_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS payroll_time_inputs_source_leave_once_uq
  ON public.payroll_time_inputs (tenant_id, source_leave_decision_id)
  WHERE source_leave_decision_id IS NOT NULL;

-- 2. current-leaf guard on the remaining leaf-carrying writers --------------
DROP TRIGGER IF EXISTS staff_leave_requests_leaf_guard ON public.staff_leave_requests;
CREATE TRIGGER staff_leave_requests_leaf_guard
  BEFORE INSERT ON public.staff_leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS leave_evidence_leaf_guard ON public.leave_evidence;
CREATE TRIGGER leave_evidence_leaf_guard
  BEFORE INSERT ON public.leave_evidence
  FOR EACH ROW EXECUTE FUNCTION public.wl_staff_current_leaf_guard();
DROP TRIGGER IF EXISTS leave_balance_ledger_leaf_guard ON public.leave_balance_ledger;
CREATE TRIGGER leave_balance_ledger_leaf_guard
  BEFORE INSERT ON public.leave_balance_ledger
  FOR EACH ROW WHEN (NEW.leave_request_version_id IS NULL)
  EXECUTE FUNCTION public.wl_staff_current_leaf_guard();

-- 3. a ledger debit/refund carries its request's leave type -----------------
CREATE OR REPLACE FUNCTION public.wl_ledger_type_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.leave_request_versions v
     WHERE v.id = NEW.leave_request_version_id
       AND v.tenant_id = NEW.tenant_id
       AND v.leave_type_ref = NEW.leave_type_ref
  ) THEN
    RAISE EXCEPTION 'a ledger entry carries the leave type of its request version'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS leave_balance_ledger_type_guard ON public.leave_balance_ledger;
CREATE TRIGGER leave_balance_ledger_type_guard
  BEFORE INSERT ON public.leave_balance_ledger
  FOR EACH ROW WHEN (NEW.leave_request_version_id IS NOT NULL)
  EXECUTE FUNCTION public.wl_ledger_type_guard();

-- 4. a decision's days agree with the days requested ------------------------
CREATE OR REPLACE FUNCTION public.wl_decision_days_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  asked numeric;
BEGIN
  SELECT v.requested_days INTO asked
    FROM public.leave_request_versions v
   WHERE v.id = NEW.leave_request_version_id
     AND v.tenant_id = NEW.tenant_id;
  IF asked IS NULL
     OR (NEW.decision = 'APPROVED' AND NEW.approved_days <> asked)
     OR (NEW.decision = 'PARTIAL' AND NEW.approved_days >= asked) THEN
    RAISE EXCEPTION 'approved days must agree with the days requested (APPROVED = all, PARTIAL = fewer)'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS leave_decisions_days_guard ON public.leave_decisions;
CREATE TRIGGER leave_decisions_days_guard
  BEFORE INSERT ON public.leave_decisions
  FOR EACH ROW WHEN (NEW.decision IN ('APPROVED', 'PARTIAL'))
  EXECUTE FUNCTION public.wl_decision_days_guard();

-- 5. payroll cohorts: OPEN -> FROZEN is the only change ----------------------
CREATE OR REPLACE FUNCTION public.wl_cohort_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'OPEN' AND NEW.status = 'FROZEN'
     AND (pg_catalog.to_jsonb(OLD) - 'status' - 'frozen_at')
         = (pg_catalog.to_jsonb(NEW) - 'status' - 'frozen_at') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'a payroll cohort changes only by freezing once'
    USING ERRCODE = 'integrity_constraint_violation';
END;
$$;
DROP TRIGGER IF EXISTS payroll_cohorts_guard ON public.payroll_cohorts;
CREATE TRIGGER payroll_cohorts_guard
  BEFORE UPDATE ON public.payroll_cohorts
  FOR EACH ROW EXECUTE FUNCTION public.wl_cohort_guard();

-- 6. publishing a draft stays under the employee's current leaf --------------
CREATE OR REPLACE FUNCTION public.wl_publish_leaf_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  PERFORM 1
    FROM public.staff s
   WHERE s.id = NEW.staff_id
     AND s.tenant_id = NEW.tenant_id
     AND s.organization_id = NEW.organization_id
     FOR SHARE OF s;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'a schedule is published under the employee''s current leaf'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS work_schedule_versions_publish_leaf_guard ON public.work_schedule_versions;
CREATE TRIGGER work_schedule_versions_publish_leaf_guard
  BEFORE UPDATE ON public.work_schedule_versions
  FOR EACH ROW WHEN (OLD.status = 'DRAFT' AND NEW.status = 'PUBLISHED')
  EXECUTE FUNCTION public.wl_publish_leaf_guard();
