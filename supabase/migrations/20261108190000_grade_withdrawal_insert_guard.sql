-- BP-GRADE-WITHDRAW-001 (PR #446, follow-up): 20261107120000 and 20261108170000 guard
-- withdrawn_at only on UPDATE (grades_withdrawal_lock_guard is BEFORE UPDATE). A
-- service_role INSERT could therefore create a grade already carrying withdrawn_at
-- with no approved WITHDRAW grade_revisions row. A brand-new row cannot have an
-- approved revision yet, so any non-null withdrawn_at on INSERT is refused.
-- Additive only: a separate function and trigger; existing migrations are unchanged.
BEGIN;

CREATE OR REPLACE FUNCTION public.grades_withdrawal_insert_lock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.withdrawn_at IS NOT NULL THEN
    RAISE EXCEPTION 'a grade can only be withdrawn by an approved grade revision'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grades_withdrawal_insert_guard ON public.grades;
CREATE TRIGGER grades_withdrawal_insert_guard
  BEFORE INSERT ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.grades_withdrawal_insert_lock();

COMMIT;
