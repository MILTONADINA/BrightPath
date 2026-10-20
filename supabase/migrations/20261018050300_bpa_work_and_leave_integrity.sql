-- ============================================================================
-- Migration: work-and-leave integrity walls (feature 43, BPA-WORK-AND-LEAVE)
-- Date: 2026-10-19
--
-- Three guarantees the API already relies on, now held by the database so a
-- writer that bypasses the API meets the same wall:
--   1. a decision's approved days agree with its decision: a grant is positive,
--      a rejection or cancellation grants nothing;
--   2. one ledger entry of each type per request version (a version is debited
--      once and refunded once, whatever the intent ids);
--   3. one source enters payroll once: a timesheet version or a leave decision
--      cannot be admitted into two cohorts (adjustments, which name the input
--      they adjust, are exempt).
--
-- Additive. The tables ship in the unapplied 20261018050000 migration of this
-- feature, so no existing row can conflict.
--
-- Rollback (reversible; data is not touched):
--   ALTER TABLE public.leave_decisions DROP CONSTRAINT IF EXISTS leave_decisions_days_chk;
--   DROP INDEX IF EXISTS public.leave_balance_ledger_one_entry_per_version_uq;
--   DROP INDEX IF EXISTS public.payroll_time_inputs_one_timesheet_source_uq;
--   DROP INDEX IF EXISTS public.payroll_time_inputs_one_leave_source_uq;
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'leave_decisions_days_chk'
      AND conrelid = 'public.leave_decisions'::regclass
  ) THEN
    ALTER TABLE public.leave_decisions
      ADD CONSTRAINT leave_decisions_days_chk CHECK (
        (decision IN ('APPROVED', 'PARTIAL') AND approved_days > 0)
        OR (decision IN ('REJECTED', 'CANCELLED') AND approved_days = 0)
      );
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS leave_balance_ledger_one_entry_per_version_uq
  ON public.leave_balance_ledger (tenant_id, leave_request_version_id, entry_type)
  WHERE leave_request_version_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payroll_time_inputs_one_timesheet_source_uq
  ON public.payroll_time_inputs (tenant_id, source_timesheet_version_id)
  WHERE adjusts_id IS NULL AND source_timesheet_version_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS payroll_time_inputs_one_leave_source_uq
  ON public.payroll_time_inputs (tenant_id, source_leave_decision_id)
  WHERE adjusts_id IS NULL AND source_leave_decision_id IS NOT NULL;
