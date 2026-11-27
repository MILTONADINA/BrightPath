-- BPA-ACADEMIC-STRUCTURE FR-006 (features/feature-02-academic-structure.md):
-- max_marks is a database integer and must not stay authoritative. This is the
-- ADDITIVE expand step only: max_marks_exact numeric(12,4) is added, backfilled
-- from max_marks, and becomes the column the application reads. max_marks is
-- kept and still written so legacy readers keep working. Dropping max_marks is a
-- separate contraction change and is not part of this migration.
BEGIN;

-- Stop rather than rewrite legacy data: a non-positive integer maximum has no
-- valid exact interpretation and must be resolved by a person.
DO $$
DECLARE
  bad_count integer;
BEGIN
  SELECT COUNT(*) INTO bad_count
    FROM public.assessments
   WHERE max_marks IS NULL OR max_marks <= 0;
  IF bad_count > 0 THEN
    RAISE EXCEPTION
      'assessments_max_marks_exact: % rows have a non-positive or NULL max_marks; resolve before migrating',
      bad_count;
  END IF;
END
$$;

ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS max_marks_exact numeric(12,4);

UPDATE public.assessments
   SET max_marks_exact = max_marks
 WHERE max_marks_exact IS NULL;

ALTER TABLE public.assessments
  ALTER COLUMN max_marks_exact SET NOT NULL;

ALTER TABLE public.assessments
  DROP CONSTRAINT IF EXISTS assessments_max_marks_exact_positive;
ALTER TABLE public.assessments
  ADD CONSTRAINT assessments_max_marks_exact_positive CHECK (max_marks_exact > 0);

COMMIT;
