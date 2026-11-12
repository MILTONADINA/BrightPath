-- US-60.6 / FR-013 / FR-012 (feature 60, conduct and due process).
-- The finalization instant of a hearing is its own column, set once inside the
-- finalization transaction. The appeal window and the sanction gate read this
-- instant, never updated_at, so editing a finalized hearing cannot move the
-- appeal window. A trigger makes the instant immutable once set.
BEGIN;

ALTER TABLE public.disciplinary_hearings
  ADD COLUMN IF NOT EXISTS finalized_at timestamptz;

-- Legacy final hearings have no recorded instant. updated_at is the best
-- available approximation and is the only backfill source; no other row is
-- guessed. Rows that remain final without an instant are refused by the CHECK.
UPDATE public.disciplinary_hearings
   SET finalized_at = updated_at
 WHERE is_final IS TRUE AND finalized_at IS NULL;

ALTER TABLE public.disciplinary_hearings
  DROP CONSTRAINT IF EXISTS disciplinary_hearings_final_has_instant_check;
ALTER TABLE public.disciplinary_hearings
  ADD CONSTRAINT disciplinary_hearings_final_has_instant_check
  CHECK (is_final IS NOT TRUE OR finalized_at IS NOT NULL);

CREATE OR REPLACE FUNCTION public.disciplinary_hearings_finalized_at_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF OLD.finalized_at IS NOT NULL
     AND NEW.finalized_at IS DISTINCT FROM OLD.finalized_at THEN
    RAISE EXCEPTION 'disciplinary_hearings.finalized_at is immutable once set'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS disciplinary_hearings_finalized_at_immutable
  ON public.disciplinary_hearings;
CREATE TRIGGER disciplinary_hearings_finalized_at_immutable
  BEFORE UPDATE OF finalized_at ON public.disciplinary_hearings
  FOR EACH ROW
  EXECUTE FUNCTION public.disciplinary_hearings_finalized_at_immutable();

COMMIT;
