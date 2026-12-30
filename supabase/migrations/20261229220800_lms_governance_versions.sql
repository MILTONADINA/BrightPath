-- Feature 66 FR-001/002/004/007; feature 69 FR-005; A1-A4 (2026-12-22).
-- Additive version store only. No legacy projection is rewritten or imported.
-- Restore path: additive. Reversal is a new migration that drops the table
--   public.lms_governance_versions (its triggers go with it), then the function
--   public.lms_governance_history_guard(). Rows written since apply are lost by the
--   removal, so export them first if they must be kept.
BEGIN;
CREATE TABLE public.lms_governance_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('lms_capability_profile', 'lms_external_resource_registry', 'lms_transfer_limits')),
  version_no integer NOT NULL CHECK (version_no > 0),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  source_ref text NOT NULL CHECK (btrim(source_ref) <> ''),
  actor_id uuid NOT NULL,
  subject_id uuid NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  profile_version text NOT NULL CHECK (btrim(profile_version) <> ''),
  artifact_ref text NOT NULL CHECK (btrim(artifact_ref) <> ''),
  provenance text NOT NULL CHECK (btrim(provenance) <> ''),
  state text NOT NULL CHECK (state IN ('published', 'withdrawn')),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL,
  values jsonb NOT NULL CHECK (jsonb_typeof(values) = 'object'),
  operation_id text NOT NULL CHECK (operation_id = 'lms.governance.' || family || '.publish'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_governance_window CHECK (effective_to > effective_from),
  CONSTRAINT lms_governance_separation CHECK (family = 'lms_capability_profile' OR actor_id <> subject_id),
  CONSTRAINT lms_governance_scope_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT lms_governance_version_key UNIQUE (tenant_id, organization_id, family, version_no),
  CONSTRAINT lms_governance_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);
ALTER TABLE public.lms_governance_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_governance_deny_direct ON public.lms_governance_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_governance_versions FROM anon, authenticated;
REVOKE UPDATE, DELETE, TRUNCATE ON public.lms_governance_versions FROM service_role;
GRANT SELECT, INSERT ON public.lms_governance_versions TO service_role;
CREATE FUNCTION public.lms_governance_history_guard() RETURNS trigger
  LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'LMS_GOVERNANCE_HISTORY_IMMUTABLE' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER lms_governance_no_mutation BEFORE UPDATE OR DELETE
  ON public.lms_governance_versions FOR EACH ROW
  EXECUTE FUNCTION public.lms_governance_history_guard();
CREATE TRIGGER lms_governance_no_truncate BEFORE TRUNCATE
  ON public.lms_governance_versions FOR EACH STATEMENT
  EXECUTE FUNCTION public.lms_governance_history_guard();
COMMIT;
