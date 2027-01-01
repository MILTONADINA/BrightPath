-- Feature 62 (b0101): publishing an institution policy or classification takes two people.
-- Two draft tables (append-only; the newest draft of a school is the only one published), the
-- drafter and draft on each published version, and where a classification version came from.
--
-- Review declarations (gate 73):
-- Restore path: forward recovery. Reversal is a new migration that drops the tables
--   institution_policy_drafts and institution_taxonomy_drafts, then the columns drafted_by and
--   draft_id of institution_policy_versions and drafted_by, draft_id and source of
--   institution_taxonomy_versions. Drafts written since apply are lost, so export them first.
-- End of review declarations.
BEGIN;

ALTER TABLE public.institution_taxonomy_versions
  ADD COLUMN drafted_by UUID,
  ADD COLUMN draft_id UUID,
  ADD COLUMN source TEXT
    CONSTRAINT institution_taxonomy_versions_source_check
    CHECK (source IS NULL OR source = 'school founding');
ALTER TABLE public.institution_policy_versions
  ADD COLUMN drafted_by UUID,
  ADD COLUMN draft_id UUID;

CREATE TABLE public.institution_taxonomy_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  draft_no INTEGER NOT NULL,
  base_version_no INTEGER NOT NULL,
  institution_type TEXT NOT NULL,
  local_label TEXT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  drafted_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_taxonomy_drafts_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_taxonomy_drafts_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_taxonomy_drafts_type_check
    CHECK (institution_type IN ('PRE_PRIMARY', 'PRIMARY', 'SECONDARY', 'COLLEGE', 'POLYTECHNIC', 'TVET', 'UNIVERSITY')),
  CONSTRAINT institution_taxonomy_drafts_label_check
    CHECK (local_label IS NULL OR char_length(local_label) BETWEEN 1 AND 120),
  CONSTRAINT institution_taxonomy_drafts_number_check CHECK (draft_no >= 1 AND base_version_no >= 0),
  CONSTRAINT institution_taxonomy_drafts_number_key UNIQUE (organization_id, draft_no),
  CONSTRAINT institution_taxonomy_drafts_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX institution_taxonomy_drafts_scope_idx
  ON public.institution_taxonomy_drafts (tenant_id, organization_id, draft_no DESC);

CREATE TABLE public.institution_policy_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  draft_no INTEGER NOT NULL,
  base_version_no INTEGER NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL,
  effective_to TIMESTAMPTZ,
  age_of_majority_years INTEGER NOT NULL,
  minor_requires_guardian BOOLEAN NOT NULL,
  adult_guardian_access TEXT NOT NULL,
  calendar_ref TEXT NOT NULL,
  timezone TEXT NOT NULL,
  grading_scheme_ref TEXT NOT NULL,
  attendance_mode TEXT NOT NULL,
  notify_guardian_of_minor_absence BOOLEAN NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  drafted_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT institution_policy_drafts_tenant_fkey
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT institution_policy_drafts_org_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT institution_policy_drafts_window_check
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT institution_policy_drafts_age_check CHECK (age_of_majority_years BETWEEN 1 AND 40),
  CONSTRAINT institution_policy_drafts_access_check
    CHECK (adult_guardian_access IN ('explicit_grant_only', 'none')),
  CONSTRAINT institution_policy_drafts_mode_check
    CHECK (attendance_mode IN ('daily', 'per_session')),
  CONSTRAINT institution_policy_drafts_number_check CHECK (draft_no >= 1 AND base_version_no >= 0),
  CONSTRAINT institution_policy_drafts_number_key UNIQUE (organization_id, draft_no),
  CONSTRAINT institution_policy_drafts_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX institution_policy_drafts_scope_idx
  ON public.institution_policy_drafts (tenant_id, organization_id, draft_no DESC);

CREATE TRIGGER institution_taxonomy_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.institution_taxonomy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_immutable();
CREATE TRIGGER institution_taxonomy_drafts_school_leaf
  BEFORE INSERT ON public.institution_taxonomy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_require_school_leaf();
CREATE TRIGGER institution_policy_drafts_immutable
  BEFORE UPDATE OR DELETE ON public.institution_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_immutable();
CREATE TRIGGER institution_policy_drafts_school_leaf
  BEFORE INSERT ON public.institution_policy_drafts
  FOR EACH ROW EXECUTE FUNCTION public.institution_versions_require_school_leaf();

ALTER TABLE public.institution_taxonomy_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_policy_drafts ENABLE ROW LEVEL SECURITY;

CREATE POLICY institution_taxonomy_drafts_deny_direct
  ON public.institution_taxonomy_drafts
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY institution_policy_drafts_deny_direct
  ON public.institution_policy_drafts
  AS RESTRICTIVE FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.institution_taxonomy_drafts FROM anon, authenticated;
REVOKE ALL ON TABLE public.institution_policy_drafts FROM anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.institution_taxonomy_drafts TO service_role;
GRANT SELECT, INSERT ON TABLE public.institution_policy_drafts TO service_role;

COMMIT;
