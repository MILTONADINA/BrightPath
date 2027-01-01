-- Feature 66 FR-003/004; feature 71 protected opaque accommodation versions.
-- Additive only: no backfill, replacement or mutation of existing grants/partitions.
-- These are protected decision stores. The draft may contain sensitive
-- accommodation input and MUST NOT be projected into ordinary LMS reads or audit.
-- Restore path: additive. Reversal is a new migration that drops, in this order,
--   the tables public.lms_accommodation_decisions, public.lms_guardian_grant_decisions
--   and public.lms_access_policy_versions (their triggers go with them), then the
--   function public.lms_access_decision_immutable(). Rows written since apply are
--   lost by the removal, so export them first if they must be kept.
CREATE FUNCTION public.lms_access_decision_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'LMS.ACCESS.APPEND_ONLY' USING ERRCODE = '23514';
END;
$$;

CREATE TABLE public.lms_access_policy_versions (
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  version_no integer NOT NULL CHECK (version_no > 0),
  actor_id uuid NOT NULL,
  requested_by uuid NOT NULL CHECK (actor_id <> requested_by),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  provenance_ref text NOT NULL CHECK (btrim(provenance_ref) <> ''),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz NOT NULL CHECK (effective_until > effective_from),
  draft_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  family text NOT NULL CHECK (family IN ('lms_guardian_material', 'lms_accommodation')),
  policy_text text NOT NULL CHECK (btrim(policy_text) <> ''),
  state text NOT NULL CHECK (state IN ('approved', 'revoked')),
  CONSTRAINT lms_access_policy_version_key UNIQUE (tenant_id, organization_id, family, version_no),
  CONSTRAINT lms_access_policy_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT lms_access_policy_scope_key UNIQUE (tenant_id, organization_id, id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id)
);

CREATE TABLE public.lms_guardian_grant_decisions (
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  version_no integer NOT NULL CHECK (version_no > 0),
  actor_id uuid NOT NULL,
  requested_by uuid NOT NULL CHECK (actor_id <> requested_by),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  provenance_ref text NOT NULL CHECK (btrim(provenance_ref) <> ''),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz NOT NULL CHECK (effective_until > effective_from),
  draft_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  material_id uuid NOT NULL,
  student_id uuid NOT NULL,
  guardian_user_id uuid NOT NULL CHECK (guardian_user_id NOT IN (actor_id, requested_by)),
  purpose text NOT NULL CHECK (purpose = 'learning_content'),
  projection text NOT NULL CHECK (projection IN ('summary','content')),
  publication_version integer NOT NULL CHECK (publication_version > 0),
  release_profile_version text NOT NULL CHECK (btrim(release_profile_version) <> ''),
  policy_id uuid NOT NULL,
  record_ref uuid,
  state text NOT NULL CHECK (state IN ('approved', 'revoked')),
  CHECK ((state = 'approved') = (record_ref IS NOT NULL)),
  CONSTRAINT lms_guardian_decision_version_key UNIQUE (tenant_id, organization_id, material_id, student_id, guardian_user_id, purpose, version_no),
  CONSTRAINT lms_guardian_decision_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id),
  FOREIGN KEY (tenant_id, organization_id, policy_id)
    REFERENCES public.lms_access_policy_versions(tenant_id, organization_id, id)
);

CREATE TABLE public.lms_accommodation_decisions (
  operation_id text NOT NULL CHECK (btrim(operation_id) <> ''),
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> ''),
  version_no integer NOT NULL CHECK (version_no > 0),
  actor_id uuid NOT NULL,
  requested_by uuid NOT NULL CHECK (actor_id <> requested_by),
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  provenance_ref text NOT NULL CHECK (btrim(provenance_ref) <> ''),
  effective_from timestamptz NOT NULL,
  effective_until timestamptz NOT NULL CHECK (effective_until > effective_from),
  draft_id uuid NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  owner_ref uuid NOT NULL,
  policy_id uuid NOT NULL,
  record_ref uuid,
  state text NOT NULL CHECK (state IN ('approved', 'revoked')),
  CHECK ((state = 'approved') = (record_ref IS NOT NULL)),
  CONSTRAINT lms_accommodation_decision_version_key UNIQUE (tenant_id, organization_id, owner_ref, version_no),
  CONSTRAINT lms_accommodation_decision_intent_key UNIQUE (tenant_id, organization_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id),
  FOREIGN KEY (tenant_id, organization_id, policy_id)
    REFERENCES public.lms_access_policy_versions(tenant_id, organization_id, id)
);

ALTER TABLE public.lms_access_policy_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_access_policy_versions_deny_direct ON public.lms_access_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_access_policy_versions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_access_policy_versions TO service_role;
CREATE TRIGGER lms_access_policy_versions_immutable BEFORE UPDATE OR DELETE ON public.lms_access_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.lms_access_decision_immutable();
CREATE TRIGGER lms_access_policy_versions_no_truncate BEFORE TRUNCATE ON public.lms_access_policy_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_access_decision_immutable();

ALTER TABLE public.lms_guardian_grant_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_guardian_grant_decisions_deny_direct ON public.lms_guardian_grant_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_guardian_grant_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_guardian_grant_decisions TO service_role;
CREATE TRIGGER lms_guardian_grant_decisions_immutable BEFORE UPDATE OR DELETE ON public.lms_guardian_grant_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lms_access_decision_immutable();
CREATE TRIGGER lms_guardian_grant_decisions_no_truncate BEFORE TRUNCATE ON public.lms_guardian_grant_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_access_decision_immutable();

ALTER TABLE public.lms_accommodation_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY lms_accommodation_decisions_deny_direct ON public.lms_accommodation_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.lms_accommodation_decisions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.lms_accommodation_decisions TO service_role;
CREATE TRIGGER lms_accommodation_decisions_immutable BEFORE UPDATE OR DELETE ON public.lms_accommodation_decisions
  FOR EACH ROW EXECUTE FUNCTION public.lms_access_decision_immutable();
CREATE TRIGGER lms_accommodation_decisions_no_truncate BEFORE TRUNCATE ON public.lms_accommodation_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.lms_access_decision_immutable();
