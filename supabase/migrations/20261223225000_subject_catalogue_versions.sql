-- STRUCT-SUBJ-001..003 (features/feature-02-academic-structure.md), audit J115.
-- A school's core-subject designation: append-only drafts and publications.
-- Nothing existing is altered, seeded or imported.
-- Forward recovery: the objects are new. To withdraw them, ship a later
-- migration that drops subject_catalogue_versions, subject_catalogue_drafts and
-- subject_catalogue_append_only(); export the rows first if they must be kept.
-- A wrong publication is corrected by publishing a higher version, never edited.
BEGIN;

CREATE TABLE public.subject_catalogue_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  subject_code    varchar(50) NOT NULL CHECK (btrim(subject_code) <> ''),
  is_core         boolean NOT NULL,
  base_version    integer NOT NULL CHECK (base_version >= 0),
  reason          varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  drafted_by      uuid NOT NULL,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subject_catalogue_drafts_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT subject_catalogue_drafts_intent_key
    UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT subject_catalogue_drafts_content_key
    UNIQUE (id, tenant_id, organization_id, subject_code, is_core, drafted_by)
);

CREATE TABLE public.subject_catalogue_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  subject_code    varchar(50) NOT NULL,
  is_core         boolean NOT NULL,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  draft_id        uuid NOT NULL,
  drafted_by      uuid NOT NULL,
  published_by    uuid NOT NULL,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  published_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subject_catalogue_versions_second_person
    CHECK (published_by <> drafted_by),
  -- The publication carries exactly what was drafted, in the drafting school.
  CONSTRAINT subject_catalogue_versions_draft_fkey
    FOREIGN KEY (draft_id, tenant_id, organization_id, subject_code, is_core, drafted_by)
    REFERENCES public.subject_catalogue_drafts
      (id, tenant_id, organization_id, subject_code, is_core, drafted_by)
    ON DELETE CASCADE,
  CONSTRAINT subject_catalogue_versions_draft_key UNIQUE (draft_id),
  CONSTRAINT subject_catalogue_versions_version_key
    UNIQUE (tenant_id, organization_id, subject_code, version_no),
  CONSTRAINT subject_catalogue_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE INDEX subject_catalogue_drafts_page_idx
  ON public.subject_catalogue_drafts (tenant_id, organization_id, created_at DESC, id DESC);

-- A row is only ever removed with its whole tenant: in that cascade the tenant
-- row is already gone when this trigger runs.
CREATE OR REPLACE FUNCTION public.subject_catalogue_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'subject catalogue rows are append-only; publish a new version'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER subject_catalogue_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.subject_catalogue_drafts
  FOR EACH ROW EXECUTE FUNCTION public.subject_catalogue_append_only();
CREATE TRIGGER subject_catalogue_versions_append_only
  BEFORE UPDATE OR DELETE ON public.subject_catalogue_versions
  FOR EACH ROW EXECUTE FUNCTION public.subject_catalogue_append_only();

REVOKE ALL ON FUNCTION public.subject_catalogue_append_only()
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.subject_catalogue_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subject_catalogue_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY subject_catalogue_drafts_deny_direct
  ON public.subject_catalogue_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY subject_catalogue_versions_deny_direct
  ON public.subject_catalogue_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.subject_catalogue_drafts, public.subject_catalogue_versions
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.subject_catalogue_drafts, public.subject_catalogue_versions
  TO service_role;

COMMIT;
