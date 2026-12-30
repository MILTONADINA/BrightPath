-- feature-62 SR-001..SR-007 (audit J096, J107, J087): versioned, append-only
-- school records for department membership, subject assignment and milestone
-- definition. Additive only: no existing table or row is changed.
--
-- Forward recovery: the two tables are new and nothing else references them.
-- To withdraw the feature, ship code that no longer reads or writes them and
-- leave the tables in place (they hold the school's attributable history). A
-- defect in a guard is corrected by a later migration that replaces the
-- function; history is never rewritten.

CREATE TABLE public.school_record_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  family VARCHAR(40) NOT NULL,
  record_key VARCHAR(200) NOT NULL,
  version_no INTEGER NOT NULL,
  staff_id UUID,
  department_id UUID,
  subject_id UUID,
  class_id UUID,
  academic_year_id UUID,
  is_primary BOOLEAN,
  role_in_dept VARCHAR(100),
  domain VARCHAR(100),
  milestone_name VARCHAR(255),
  description TEXT,
  age_range_months_min INTEGER,
  age_range_months_max INTEGER,
  indicators TEXT[],
  sort_order INTEGER,
  subject_user_id UUID,
  ends BOOLEAN NOT NULL DEFAULT false,
  effective_from TIMESTAMPTZ(6) NOT NULL,
  reason TEXT NOT NULL,
  drafted_by UUID NOT NULL,
  drafted_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  intent_digest VARCHAR(64) NOT NULL,
  CONSTRAINT school_record_versions_family_check
    CHECK (family IN ('staff_department', 'staff_subject_assignment', 'developmental_milestone')),
  CONSTRAINT school_record_versions_version_no_check CHECK (version_no >= 1),
  CONSTRAINT school_record_versions_fields_check CHECK (
    CASE family
      WHEN 'staff_department' THEN
        staff_id IS NOT NULL AND department_id IS NOT NULL AND subject_user_id IS NOT NULL
      WHEN 'staff_subject_assignment' THEN
        staff_id IS NOT NULL AND subject_id IS NOT NULL AND subject_user_id IS NOT NULL
      ELSE
        domain IS NOT NULL AND milestone_name IS NOT NULL
        AND age_range_months_min IS NOT NULL AND age_range_months_max IS NOT NULL
        AND age_range_months_min <= age_range_months_max
    END
  ),
  CONSTRAINT school_record_versions_reason_check CHECK (length(btrim(reason)) > 0),
  -- SR-008: one spelling per record; an upper-case id cannot open a second series.
  CONSTRAINT school_record_versions_key_case_check CHECK (record_key = lower(record_key)),
  -- SR-003: nobody drafts their own membership or assignment.
  CONSTRAINT school_record_versions_self_check
    CHECK (subject_user_id IS NULL OR subject_user_id <> drafted_by),
  CONSTRAINT school_record_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_record_versions_series_key
    UNIQUE (tenant_id, organization_id, family, record_key, version_no),
  CONSTRAINT school_record_versions_scope_key UNIQUE (tenant_id, organization_id, id)
);

CREATE TABLE public.school_record_publications (
  version_id UUID PRIMARY KEY,
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  published_by UUID NOT NULL,
  published_at TIMESTAMPTZ(6) NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  CONSTRAINT school_record_publications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT school_record_publications_scope_key
    UNIQUE (tenant_id, organization_id, version_id),
  CONSTRAINT school_record_publications_version_fkey
    FOREIGN KEY (tenant_id, organization_id, version_id)
    REFERENCES public.school_record_versions (tenant_id, organization_id, id)
    ON DELETE NO ACTION
);

CREATE FUNCTION public.school_record_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'SCHOOL_RECORD.APPEND_ONLY: % on %', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END
$$;

-- SR-003: a publisher is neither the drafter nor the staff member concerned,
-- and a version older than a published one of the same record is refused.
CREATE FUNCTION public.school_record_publication_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  target public.school_record_versions%ROWTYPE;
BEGIN
  SELECT * INTO target FROM public.school_record_versions v
   WHERE v.id = NEW.version_id AND v.tenant_id = NEW.tenant_id
     AND v.organization_id = NEW.organization_id;
  IF NEW.published_by = target.drafted_by OR NEW.published_by = target.subject_user_id THEN
    RAISE EXCEPTION 'SCHOOL_RECORD.SELF_PUBLISH' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.school_record_versions v
      JOIN public.school_record_publications p ON p.version_id = v.id
     WHERE v.tenant_id = target.tenant_id AND v.organization_id = target.organization_id
       AND v.family = target.family AND v.record_key = target.record_key
       AND v.version_no > target.version_no
  ) THEN
    RAISE EXCEPTION 'SCHOOL_RECORD.STALE_VERSION' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER school_record_publications_guard
  BEFORE INSERT ON public.school_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.school_record_publication_guard();

CREATE TRIGGER school_record_versions_append_only
  BEFORE UPDATE OR DELETE ON public.school_record_versions
  FOR EACH ROW EXECUTE FUNCTION public.school_record_append_only();
CREATE TRIGGER school_record_versions_no_truncate
  BEFORE TRUNCATE ON public.school_record_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.school_record_append_only();
CREATE TRIGGER school_record_publications_append_only
  BEFORE UPDATE OR DELETE ON public.school_record_publications
  FOR EACH ROW EXECUTE FUNCTION public.school_record_append_only();
CREATE TRIGGER school_record_publications_no_truncate
  BEFORE TRUNCATE ON public.school_record_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.school_record_append_only();

ALTER TABLE public.school_record_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_record_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY school_record_versions_deny_direct ON public.school_record_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY school_record_publications_deny_direct ON public.school_record_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.school_record_versions FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.school_record_publications FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.school_record_versions TO service_role;
GRANT SELECT, INSERT ON TABLE public.school_record_publications TO service_role;
REVOKE ALL ON FUNCTION public.school_record_append_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.school_record_publication_guard() FROM PUBLIC, anon, authenticated;
