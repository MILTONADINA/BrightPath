-- STRUCT-TERM-001/002 (features/feature-02-academic-structure.md), audit J094.
-- A course enrolment can name the academic-period version it was made under;
-- the binding and the version are permanent. Additive: one nullable column, no
-- existing row is rewritten.
-- Forward recovery: a later migration drops the two triggers, their functions,
-- the constraint, the two indexes and the column; export the column first if the
-- bindings must be kept. A wrong period is corrected by publishing a new
-- version, never by editing one.
BEGIN;

CREATE UNIQUE INDEX tertiary_academic_period_versions_tenant_id_key
  ON public.tertiary_academic_period_versions (tenant_id, id);

ALTER TABLE public.student_course_enrollments
  ADD COLUMN academic_period_version_id uuid;

ALTER TABLE public.student_course_enrollments
  ADD CONSTRAINT student_course_enrollments_period_version_fkey
  FOREIGN KEY (tenant_id, academic_period_version_id)
  REFERENCES public.tertiary_academic_period_versions (tenant_id, id);

CREATE INDEX student_course_enrollments_period_version_idx
  ON public.student_course_enrollments (tenant_id, academic_period_version_id)
  WHERE academic_period_version_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enrolment_period_version_is_permanent()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'an enrolment keeps the academic period version it was made under'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER student_course_enrollments_period_version_permanent
  BEFORE UPDATE ON public.student_course_enrollments
  FOR EACH ROW
  WHEN (OLD.academic_period_version_id IS NOT NULL
        AND NEW.academic_period_version_id IS DISTINCT FROM OLD.academic_period_version_id)
  EXECUTE FUNCTION public.enrolment_period_version_is_permanent();

-- A version is only ever removed with its whole tenant: in that cascade the
-- tenant row is already gone when this trigger runs.
CREATE OR REPLACE FUNCTION public.academic_period_versions_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'academic period versions are append-only; publish a new version'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER tertiary_academic_period_versions_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_academic_period_versions
  FOR EACH ROW EXECUTE FUNCTION public.academic_period_versions_append_only();

REVOKE ALL ON FUNCTION public.enrolment_period_version_is_permanent()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.academic_period_versions_append_only()
  FROM PUBLIC, anon, authenticated;

COMMIT;
