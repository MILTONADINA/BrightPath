-- BP-ENROLMENT-CREATE-001 (feature 96 FR-013; owner decision 2026-12-22: memberships
-- are the enrolment store, read behind one helper).
--
-- A school links a cohort version to one class section. The link is a versioned
-- record: drafted by one person, published by a different person, never edited or
-- deleted once published. A later publication supersedes it. Additive only: no
-- existing table or row is changed.
--
-- Forward recovery: a wrong link is corrected by drafting and publishing a new
-- version for the same cohort version. The table is never dropped or rewritten; a
-- faulty release is rolled back by deploying the previous application, which does
-- not read this table.
BEGIN;

CREATE TABLE IF NOT EXISTS public.cohort_section_link_versions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  cohort_version_id uuid NOT NULL,
  class_section_id  uuid NOT NULL REFERENCES public.class_sections(id) ON DELETE RESTRICT,
  version_no        integer NOT NULL CHECK (version_no >= 1),
  status            text NOT NULL CHECK (status IN ('draft', 'published', 'superseded')),
  drafted_by        uuid NOT NULL,
  drafted_at        timestamptz NOT NULL DEFAULT now(),
  published_by      uuid,
  published_at      timestamptz,
  CONSTRAINT cohort_section_link_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT cohort_section_link_cohort_fk FOREIGN KEY (tenant_id, organization_id, cohort_version_id)
    REFERENCES public.academic_cohort_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT cohort_section_link_published_complete CHECK (
    status = 'draft' OR (published_by IS NOT NULL AND published_at IS NOT NULL)
  ),
  CONSTRAINT cohort_section_link_second_person CHECK (
    published_by IS NULL OR published_by <> drafted_by
  ),
  CONSTRAINT cohort_section_link_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT cohort_section_link_version_no_key
    UNIQUE (tenant_id, organization_id, cohort_version_id, version_no)
);

-- One authoritative section per cohort version.
CREATE UNIQUE INDEX IF NOT EXISTS uq_cohort_section_link_one_published
  ON public.cohort_section_link_versions (tenant_id, organization_id, cohort_version_id)
  WHERE status = 'published';

ALTER TABLE public.cohort_section_link_versions ENABLE ROW LEVEL SECURITY;

-- The section's class must be this school's, in the academic year of the cohort's
-- calendar. A section without a class proves no school and is refused.
CREATE OR REPLACE FUNCTION public.cohort_section_link_target_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM public.class_sections s
      JOIN public.classes c ON c.id = s.class_id AND c.tenant_id = s.tenant_id
      JOIN public.academic_cohort_versions v
        ON v.id = NEW.cohort_version_id
       AND v.tenant_id = NEW.tenant_id
       AND v.organization_id = NEW.organization_id
      JOIN public.academic_calendar_versions k
        ON k.id = v.calendar_version_id
       AND k.tenant_id = v.tenant_id
       AND k.organization_id = v.organization_id
     WHERE s.id = NEW.class_section_id
       AND s.tenant_id = NEW.tenant_id
       AND c.organization_id = NEW.organization_id
       AND c.academic_year_id = k.academic_year_id
  ) THEN
    RAISE EXCEPTION 'enrolment.section_link_target_invalid' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.cohort_section_link_version_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'draft' THEN
      RAISE EXCEPTION 'enrolment.section_link_publish_required' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'enrolment.section_link_immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'draft' AND NEW.status = 'published'
     AND (to_jsonb(NEW) - 'status' - 'published_by' - 'published_at')
       = (to_jsonb(OLD) - 'status' - 'published_by' - 'published_at') THEN
    RETURN NEW;
  END IF;
  IF OLD.status = 'published' AND NEW.status = 'superseded'
     AND (to_jsonb(NEW) - 'status') = (to_jsonb(OLD) - 'status') THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'enrolment.section_link_immutable' USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS cohort_section_link_versions_guard ON public.cohort_section_link_versions;
CREATE TRIGGER cohort_section_link_versions_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.cohort_section_link_versions
  FOR EACH ROW EXECUTE FUNCTION public.cohort_section_link_version_guard();

DROP TRIGGER IF EXISTS cohort_section_link_versions_target ON public.cohort_section_link_versions;
CREATE TRIGGER cohort_section_link_versions_target
  BEFORE INSERT OR UPDATE ON public.cohort_section_link_versions
  FOR EACH ROW WHEN (NEW.status <> 'superseded')
  EXECUTE FUNCTION public.cohort_section_link_target_guard();

DROP TRIGGER IF EXISTS cohort_section_link_versions_no_truncate ON public.cohort_section_link_versions;
CREATE TRIGGER cohort_section_link_versions_no_truncate
  BEFORE TRUNCATE ON public.cohort_section_link_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_enrolment_append_only_guard();

DROP POLICY IF EXISTS cohort_section_link_versions_deny_direct ON public.cohort_section_link_versions;
CREATE POLICY cohort_section_link_versions_deny_direct ON public.cohort_section_link_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.cohort_section_link_versions FROM PUBLIC, anon, authenticated;

COMMIT;
