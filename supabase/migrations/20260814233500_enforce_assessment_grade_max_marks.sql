-- A grade and an assessment cap are a cross-table invariant. Application
-- check-then-act guards cannot prevent a concurrent grade insert from racing a
-- cap reduction, so both directions serialize on the assessment row.

CREATE OR REPLACE FUNCTION public.enforce_grade_within_assessment_max()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  assessment_max integer;
BEGIN
  -- Tombstones retain academic history but are not active recorded grades.
  IF NEW.deleted_at IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT assessment.max_marks
    INTO assessment_max
  FROM public.assessments AS assessment
  WHERE assessment.id = NEW.assessment_id
    AND assessment.tenant_id = NEW.tenant_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Grade assessment is not in the grade tenant'
      USING ERRCODE = '23503',
            CONSTRAINT = 'grades_assessment_tenant_fkey';
  END IF;

  IF NEW.marks_obtained > assessment_max THEN
    RAISE EXCEPTION 'Grade marks % exceed assessment maximum %',
      NEW.marks_obtained, assessment_max
      USING ERRCODE = '23514',
            CONSTRAINT = 'grades_marks_within_assessment_max';
  END IF;

  -- Keep the generated percentage divisor server-authoritative in every path.
  NEW.max_marks := assessment_max;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_assessment_max_above_grades()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.max_marks < OLD.max_marks AND EXISTS (
    SELECT 1
    FROM public.grades AS grade
    WHERE grade.assessment_id = NEW.id
      AND grade.tenant_id = NEW.tenant_id
      AND grade.deleted_at IS NULL
      AND grade.marks_obtained > NEW.max_marks
  ) THEN
    RAISE EXCEPTION 'Assessment maximum % is below an existing grade',
      NEW.max_marks
      USING ERRCODE = '23514',
            CONSTRAINT = 'grades_marks_within_assessment_max';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_grade_within_assessment_max ON public.grades;
CREATE TRIGGER enforce_grade_within_assessment_max
BEFORE INSERT OR UPDATE OF
  marks_obtained, max_marks, assessment_id, tenant_id, deleted_at
ON public.grades
FOR EACH ROW
EXECUTE FUNCTION public.enforce_grade_within_assessment_max();

DROP TRIGGER IF EXISTS enforce_assessment_max_above_grades
  ON public.assessments;
CREATE TRIGGER enforce_assessment_max_above_grades
BEFORE UPDATE OF max_marks
ON public.assessments
FOR EACH ROW
EXECUTE FUNCTION public.enforce_assessment_max_above_grades();
