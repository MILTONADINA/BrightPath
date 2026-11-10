-- FR-002 (BP-HEALTH-ENCOUNTER-001) / LB-07: the school's consent/assent policy is
-- versioned configuration, not a platform default. This table records that a
-- school published a policy version (a reference to the approved policy record,
-- never its content). No row is seeded: until a school publishes one, every
-- clinical encounter record/correction refuses with CLINICAL.CONSENT_POLICY.MISSING
-- and writes nothing. Each correction version carries the policy version it was
-- made under; versions written before this column existed carry no policy id.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinical_consent_policy_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version_no       integer NOT NULL CHECK (version_no >= 1),
  policy_ref       text NOT NULL CHECK (char_length(policy_ref) BETWEEN 1 AND 200),
  published_by     uuid NOT NULL,
  intent_id        uuid NOT NULL,
  effect_digest    char(64) NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  published_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_consent_policy_versions_scope_no_key
    UNIQUE (tenant_id, organization_id, version_no),
  CONSTRAINT clinical_consent_policy_versions_intent_key
    UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_consent_policy_versions_scope
  ON public.clinical_consent_policy_versions (tenant_id, organization_id, version_no);

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer and predicates every query on tenant and school.
ALTER TABLE public.clinical_consent_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_consent_policy_versions_deny_direct
  ON public.clinical_consent_policy_versions;
CREATE POLICY clinical_consent_policy_versions_deny_direct
  ON public.clinical_consent_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.clinic_visit_versions
  ADD COLUMN IF NOT EXISTS consent_policy_version_id uuid
    REFERENCES public.clinical_consent_policy_versions(id);

COMMIT;
