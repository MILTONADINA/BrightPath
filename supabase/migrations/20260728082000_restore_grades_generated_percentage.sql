-- Restore the generated-column contract from the canonical Prisma baseline.
-- Prisma omits percentage from writes because the database is responsible for
-- it; the ordinary nullable column in the Supabase baseline therefore left
-- every created grade with percentage = NULL.

BEGIN;

DO $$
BEGIN
  -- Current write DTOs require a positive divisor. Stop for owner-led cleanup
  -- if invalid legacy data would make the canonical expression divide by zero.
  IF EXISTS (
    SELECT 1
    FROM public.grades
    WHERE max_marks <= 0
  ) THEN
    RAISE EXCEPTION
      'Cannot restore grades.percentage: legacy rows have non-positive max_marks';
  END IF;
END
$$;

-- Deliberately omit CASCADE: a live-only dependent object must abort this
-- repair instead of being silently destroyed.
ALTER TABLE public.grades
  DROP COLUMN percentage;

ALTER TABLE public.grades
  ADD COLUMN percentage DECIMAL(5,2)
  GENERATED ALWAYS AS (
    (marks_obtained / (max_marks)::numeric) * (100)::numeric
  ) STORED;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'grades'
      AND column_name = 'percentage'
      AND data_type = 'numeric'
      AND numeric_precision = 5
      AND numeric_scale = 2
      AND is_generated = 'ALWAYS'
  ) THEN
    RAISE EXCEPTION
      'grades.percentage is not a generated DECIMAL(5,2) column';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.grades
    WHERE percentage IS DISTINCT FROM
      round((marks_obtained / max_marks::numeric) * 100, 2)
  ) THEN
    RAISE EXCEPTION
      'grades.percentage was not backfilled from marks_obtained/max_marks';
  END IF;
END
$$;

COMMIT;
