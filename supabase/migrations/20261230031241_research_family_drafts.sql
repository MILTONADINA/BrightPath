-- Feature 77 FR-029, PROVISIONAL. Expand only; no existing rows change.
-- Rollback: withdraw the draft writer and archive its rows before dropping the table.
BEGIN;
CREATE TABLE public.research_family_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('BP-RESEARCH-001', 'BP-TVET-COMPETENCY-001')),
  profile_version text NOT NULL CHECK (length(profile_version) BETWEEN 1 AND 100 AND btrim(profile_version) = profile_version),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  drafted_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  revision bigint GENERATED ALWAYS AS IDENTITY,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT research_family_drafts_version_key UNIQUE (tenant_id, organization_id, family, profile_version),
  CONSTRAINT research_family_drafts_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX research_family_drafts_latest_idx ON public.research_family_drafts
  (tenant_id, organization_id, family, revision DESC);
ALTER TABLE public.research_family_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY research_family_drafts_no_client ON public.research_family_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.research_family_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.research_family_drafts TO service_role;
CREATE TRIGGER research_family_drafts_append_only BEFORE UPDATE OR DELETE ON public.research_family_drafts
  FOR EACH ROW EXECUTE FUNCTION public.research_family_activation_history_append_only();
CREATE TRIGGER research_family_drafts_no_truncate BEFORE TRUNCATE ON public.research_family_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.research_family_activation_history_append_only();
COMMIT;
