-- STRUCT-PROG-001..003 (features/feature-02-academic-structure.md), audit J084.
-- The governed lifecycle of an academic_programs record: append-only drafts and
-- publications. Nothing existing is altered, seeded or imported; the
-- academic_programs row of a new programme is inserted by the publication.
-- Forward recovery: the objects are new. To withdraw them, ship a later
-- migration that drops academic_programme_versions, academic_programme_drafts
-- and academic_programme_append_only(); export the rows first if they must be
-- kept. academic_programs rows created by a publication stay. A wrong
-- publication is corrected by publishing a higher version, never edited.
BEGIN;

CREATE TABLE public.academic_programme_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  -- The academic_programs id this draft names; the row may not exist yet.
  programme_id    uuid NOT NULL,
  department_id   uuid NOT NULL,
  code            varchar(50) NOT NULL CHECK (btrim(code) <> ''),
  name            varchar(255) NOT NULL CHECK (btrim(name) <> ''),
  program_type    varchar(100) NOT NULL CHECK (btrim(program_type) <> ''),
  duration_years  numeric(3,1) NOT NULL CHECK (duration_years > 0),
  total_credits   integer NOT NULL CHECK (total_credits >= 0),
  description     varchar(4000),
  requirements    varchar(4000),
  is_offered      boolean NOT NULL,
  effective_from  timestamptz NOT NULL,
  base_version    integer NOT NULL CHECK (base_version >= 0),
  reason          varchar(500) NOT NULL CHECK (btrim(reason) <> ''),
  drafted_by      uuid NOT NULL,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  intent_digest   varchar(64) NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_programme_drafts_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT academic_programme_drafts_intent_key
    UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT academic_programme_drafts_content_key
    UNIQUE (id, tenant_id, organization_id, programme_id, drafted_by, effective_from)
);

CREATE TABLE public.academic_programme_versions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  programme_id    uuid NOT NULL,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  draft_id        uuid NOT NULL,
  drafted_by      uuid NOT NULL,
  published_by    uuid NOT NULL,
  effective_from  timestamptz NOT NULL,
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  published_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_programme_versions_second_person
    CHECK (published_by <> drafted_by),
  CONSTRAINT academic_programme_versions_programme_fkey
    FOREIGN KEY (tenant_id, programme_id)
    REFERENCES public.academic_programs(tenant_id, id) ON DELETE NO ACTION,
  -- The publication is of exactly this draft, in the drafting school.
  CONSTRAINT academic_programme_versions_draft_fkey
    FOREIGN KEY (draft_id, tenant_id, organization_id, programme_id, drafted_by, effective_from)
    REFERENCES public.academic_programme_drafts
      (id, tenant_id, organization_id, programme_id, drafted_by, effective_from)
    ON DELETE CASCADE,
  CONSTRAINT academic_programme_versions_draft_key UNIQUE (draft_id),
  CONSTRAINT academic_programme_versions_version_key
    UNIQUE (tenant_id, organization_id, programme_id, version_no),
  CONSTRAINT academic_programme_versions_intent_key
    UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE INDEX academic_programme_drafts_page_idx
  ON public.academic_programme_drafts (tenant_id, organization_id, id);

-- A row is only ever removed with its whole tenant: in that cascade the tenant
-- row is already gone when this trigger runs.
CREATE OR REPLACE FUNCTION public.academic_programme_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND NOT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'academic programme rows are append-only; publish a new version'
    USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER academic_programme_drafts_append_only
  BEFORE UPDATE OR DELETE ON public.academic_programme_drafts
  FOR EACH ROW EXECUTE FUNCTION public.academic_programme_append_only();
CREATE TRIGGER academic_programme_versions_append_only
  BEFORE UPDATE OR DELETE ON public.academic_programme_versions
  FOR EACH ROW EXECUTE FUNCTION public.academic_programme_append_only();

-- The same leaf rules feature 62 applies to its rule versions.
CREATE TRIGGER academic_programme_drafts_school_leaf
  BEFORE INSERT ON public.academic_programme_drafts
  FOR EACH ROW EXECUTE FUNCTION public.institution_rule_versions_require_school_leaf();
CREATE TRIGGER academic_programme_versions_programme_leaf
  BEFORE INSERT ON public.academic_programme_versions
  FOR EACH ROW EXECUTE FUNCTION public.curriculum_rule_versions_programme_leaf();

REVOKE ALL ON FUNCTION public.academic_programme_append_only()
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.academic_programme_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_programme_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY academic_programme_drafts_deny_direct
  ON public.academic_programme_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY academic_programme_versions_deny_direct
  ON public.academic_programme_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.academic_programme_drafts, public.academic_programme_versions
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.academic_programme_drafts, public.academic_programme_versions
  TO service_role;

COMMIT;
