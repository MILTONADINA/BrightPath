-- Feature 77 FR-018/029/033. PROVISIONAL: do not infer a programme for old projects.
-- Rollback must preserve explicit programme bindings and immutable draft evidence.
ALTER TABLE public.research_projects ADD COLUMN academic_program_id uuid,
  ADD CONSTRAINT research_project_academic_program_fk
  FOREIGN KEY (tenant_id, academic_program_id) REFERENCES public.academic_programs(tenant_id, id)
  ON UPDATE NO ACTION ON DELETE NO ACTION;
CREATE INDEX research_project_academic_program_idx
  ON public.research_projects(tenant_id, academic_program_id);

CREATE FUNCTION public.research_require_programme() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.academic_program_id IS DISTINCT FROM OLD.academic_program_id THEN
    RAISE EXCEPTION 'RESEARCH.PROGRAMME.IMMUTABLE';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.academic_program_id IS NULL THEN RETURN NEW; END IF;
  PERFORM 1 FROM public.student_program_enrollments e
    JOIN public.programs p ON p.id=e.program_id AND p.tenant_id=e.tenant_id
    JOIN public.academic_programs a ON a.tenant_id=e.tenant_id AND a.id=NEW.academic_program_id
    JOIN public.academic_departments d ON d.tenant_id=a.tenant_id AND d.id=a.department_id
    JOIN public.faculties f ON f.tenant_id=d.tenant_id AND f.id=d.faculty_id AND f.organization_id=p.organization_id
    WHERE e.tenant_id=NEW.tenant_id AND e.id=NEW.student_program_enrollment_id
    FOR SHARE OF e,p,a,d,f;
  IF NOT FOUND THEN RAISE EXCEPTION 'RESEARCH.PROGRAMME.NOT_AVAILABLE'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER research_project_programme BEFORE INSERT OR UPDATE OF academic_program_id, student_program_enrollment_id, tenant_id
ON public.research_projects FOR EACH ROW EXECUTE FUNCTION public.research_require_programme();

REVOKE UPDATE, DELETE, TRUNCATE ON public.research_qualification_drafts FROM service_role, PUBLIC, anon, authenticated;
CREATE FUNCTION public.research_immutable_qualification() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'RESEARCH.QUALIFICATION.IMMUTABLE';
END;
$$;
CREATE TRIGGER research_qualification_draft_immutable BEFORE UPDATE OR DELETE OR TRUNCATE
ON public.research_qualification_drafts FOR EACH STATEMENT EXECUTE FUNCTION public.research_immutable_qualification();
