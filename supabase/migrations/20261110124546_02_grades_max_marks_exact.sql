-- BPA-ACADEMIC-STRUCTURE FR-006 (features/feature-02-academic-structure.md, INV-TRUTH-026):
-- grades.max_marks is a database integer and must not stay authoritative. EXPAND ONLY:
--   * grades.max_marks_exact numeric(12,4) CHECK (> 0) is added;
--   * it is backfilled from max_marks only where that is unambiguous (max_marks > 0); a row
--     with a zero/negative integer maximum has no valid exact interpretation and stays NULL,
--     so a reader treats it as "no maximum", never as zero;
--   * a BEFORE INSERT/UPDATE trigger dual-writes it on every grade write path that does not
--     supply it explicitly (the main backend paths supply the locked assessment's exact
--     maximum themselves). max_marks and the generated percentage column are unchanged.
-- Dropping max_marks / regenerating percentage is a separate contract change, not this one.
BEGIN;

ALTER TABLE public.grades
  ADD COLUMN IF NOT EXISTS max_marks_exact numeric(12,4);

UPDATE public.grades
   SET max_marks_exact = max_marks::numeric
 WHERE max_marks_exact IS NULL
   AND max_marks > 0;

ALTER TABLE public.grades
  DROP CONSTRAINT IF EXISTS grades_max_marks_exact_positive;
ALTER TABLE public.grades
  ADD CONSTRAINT grades_max_marks_exact_positive CHECK (max_marks_exact > 0);

CREATE OR REPLACE FUNCTION public.grades_max_marks_exact_dual_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- An explicit exact maximum from the writer wins.
  IF TG_OP = 'INSERT' AND NEW.max_marks_exact IS NOT NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND (
       NEW.max_marks_exact IS DISTINCT FROM OLD.max_marks_exact
       OR NEW.max_marks IS NOT DISTINCT FROM OLD.max_marks
     ) THEN
    RETURN NEW;
  END IF;
  -- Legacy writer: mirror the integer it wrote, only when that is unambiguous.
  IF NEW.max_marks IS NOT NULL AND NEW.max_marks > 0 THEN
    NEW.max_marks_exact := NEW.max_marks::numeric;
  ELSE
    NEW.max_marks_exact := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS grades_max_marks_exact_dual_write ON public.grades;
CREATE TRIGGER grades_max_marks_exact_dual_write
  BEFORE INSERT OR UPDATE ON public.grades
  FOR EACH ROW EXECUTE FUNCTION public.grades_max_marks_exact_dual_write();

COMMIT;
