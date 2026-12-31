-- Feature 31 FR-001.e: a class teacher is a live staff member of the section's
-- tenant and school. The value may be the staff record id or its account id:
-- the teaching relationship reads both. PROVISIONAL.
-- Stored rows are not re-judged or changed; only a new or changed value is.
-- Restore path: forward recovery; a new migration drops the trigger and function.
BEGIN;
CREATE OR REPLACE FUNCTION public.enforce_class_section_teacher_scope()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.class_teacher_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.class_teacher_id IS NOT DISTINCT FROM OLD.class_teacher_id THEN
    RETURN NEW;
  END IF;
  -- One day of allowance: the writer judges end dates in the tenant's time zone.
  IF NOT EXISTS (
    SELECT 1
      FROM public.staff s
     WHERE (s.id = NEW.class_teacher_id OR s.user_id = NEW.class_teacher_id)
       AND s.tenant_id = NEW.tenant_id
       AND s.deleted_at IS NULL
       AND s.employment_status IN ('active', 'probation', 'on_leave')
       AND (s.termination_date IS NULL OR s.termination_date >= CURRENT_DATE - 1)
       AND (s.resignation_date IS NULL OR s.resignation_date >= CURRENT_DATE - 1)
       AND (s.contract_end_date IS NULL OR s.contract_end_date >= CURRENT_DATE - 1)
       AND (
         EXISTS (SELECT 1 FROM public.classes c
                  WHERE c.id = NEW.class_id AND c.tenant_id = NEW.tenant_id
                    AND c.organization_id = s.organization_id)
         OR EXISTS (SELECT 1 FROM public.programs p
                  WHERE p.id = NEW.program_id AND p.tenant_id = NEW.tenant_id
                    AND p.organization_id = s.organization_id)
       )
  ) THEN
    RAISE EXCEPTION 'class_sections_class_teacher_scope: the class teacher is not a live staff member of this school'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_class_section_teacher_scope() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS class_sections_class_teacher_scope ON public.class_sections;
CREATE TRIGGER class_sections_class_teacher_scope
  BEFORE INSERT OR UPDATE OF class_teacher_id ON public.class_sections
  FOR EACH ROW EXECUTE FUNCTION public.enforce_class_section_teacher_scope();
COMMIT;
