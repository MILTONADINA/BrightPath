-- BP-GRADE-WITHDRAW-001 (PR #446 gate round, DB-1): grades.withdrawn_at may be set
-- only by an APPROVED WITHDRAW grade_revisions row for the same grade. 20261107120000
-- states this in its comment, but its grades_withdrawal_lock trigger guards only rows
-- that are already withdrawn. A service_role UPDATE could therefore mark a live grade
-- withdrawn with no ledger row at all. This migration adds that missing existence check.
-- The decision path claims the revision (PENDING -> APPROVED) before it updates the grade,
-- inside the same transaction, so the approved row is visible to this check.
-- Additive only: this file replaces the function body and does not edit 20261107120000.
BEGIN;

CREATE OR REPLACE FUNCTION public.grades_withdrawal_lock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.withdrawn_at IS NOT NULL AND (
       NEW.withdrawn_at IS DISTINCT FROM OLD.withdrawn_at
    OR NEW.deleted_at IS NULL
    OR NEW.marks_obtained IS DISTINCT FROM OLD.marks_obtained
    OR NEW.max_marks IS DISTINCT FROM OLD.max_marks
    OR NEW.letter_grade IS DISTINCT FROM OLD.letter_grade
    OR NEW.remarks IS DISTINCT FROM OLD.remarks
    OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
    OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
  ) THEN
    RAISE EXCEPTION 'a withdrawn grade can only return through an approved grade revision'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.withdrawn_at IS NULL AND NEW.withdrawn_at IS NOT NULL AND NOT EXISTS (
       SELECT 1
       FROM public.grade_revisions r
       WHERE r.grade_id = NEW.id
         AND r.tenant_id = NEW.tenant_id
         AND r.action = 'WITHDRAW'
         AND r.status = 'APPROVED'
  ) THEN
    RAISE EXCEPTION 'a grade can only be withdrawn by an approved grade revision'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
