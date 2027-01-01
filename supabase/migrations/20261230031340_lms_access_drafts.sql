-- Feature 66 FR-009.c: the second person of an access decision is the signed-in
-- author of a stored draft. Additive only: no existing table, column or row is
-- touched. A draft may carry accommodation evidence and MUST NOT be projected
-- into ordinary LMS reads or audit.
-- Restore path: additive. Reversal is a new migration that drops the table
--   public.lms_access_drafts (its triggers go with it). Drafts written since
--   apply are lost by the removal, so export them first if they must be kept.
CREATE TABLE public.lms_access_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  version_no integer NOT NULL CHECK (version_no > 0),
  drafter_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('lms_guardian_material','lms_accommodation')),
  target_kind text NOT NULL CHECK (target_kind IN ('policy','guardian','accommodation')),
  state text NOT NULL CHECK (state IN ('approved','revoked')),
  policy_id uuid,
  student_id uuid,
  material_id uuid,
  guardian_user_id uuid,
  publication_version integer CHECK (publication_version > 0),
  release_profile_version text,
  projection text CHECK (projection IN ('summary','content')),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  provenance_ref text NOT NULL CHECK (btrim(provenance_ref) <> ''),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz NOT NULL CHECK (effective_until > effective_from),
  content text NOT NULL CHECK (btrim(content) <> ''),
  UNIQUE (tenant_id, organization_id, id, drafter_id),
  FOREIGN KEY (tenant_id, organization_id, policy_id)
    REFERENCES public.lms_access_policy_versions(tenant_id, organization_id, id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_access_draft_intent_key UNIQUE (tenant_id, organization_id, operation_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id)
);

ALTER TABLE public.lms_access_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_access_drafts_deny_direct ON public.lms_access_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_access_drafts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_access_drafts TO service_role;
CREATE TRIGGER lms_access_drafts_immutable BEFORE UPDATE OR DELETE ON public.lms_access_drafts
  FOR EACH ROW EXECUTE FUNCTION public.lms_access_decision_immutable();
CREATE TRIGGER lms_access_drafts_no_truncate BEFORE TRUNCATE ON public.lms_access_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_access_decision_immutable();
ALTER TABLE public.lms_access_policy_versions ADD FOREIGN KEY (tenant_id, organization_id, draft_id, requested_by)
  REFERENCES public.lms_access_drafts(tenant_id, organization_id, id, drafter_id);

ALTER TABLE public.lms_guardian_grant_decisions ADD FOREIGN KEY (tenant_id, organization_id, draft_id, requested_by)
  REFERENCES public.lms_access_drafts(tenant_id, organization_id, id, drafter_id);

ALTER TABLE public.lms_accommodation_decisions ADD FOREIGN KEY (tenant_id, organization_id, draft_id, requested_by)
  REFERENCES public.lms_access_drafts(tenant_id, organization_id, id, drafter_id);
