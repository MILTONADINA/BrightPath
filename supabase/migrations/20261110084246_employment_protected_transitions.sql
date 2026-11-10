-- BP-EMPLOYMENT-RESIGN-001 / BP-EMPLOYMENT-RETIRE-001 / BP-EMPLOYMENT-DEATH-CLOSE-001 /
-- BP-EMPLOYMENT-CONTRACT-END-001 (feature-16, FR-013/015/005/004, FR-022, FR-023).
--
-- 1. employment_policy_versions: the jurisdiction/policy rules a dependent employment
--    transition needs are a versioned, append-only input supplied by an authorized
--    human. Nothing is seeded: with no row for (tenant, school, jurisdiction, kind)
--    the dependent transition is refused (FR-022).
-- 2. employment_transitions: an append-only record of each attributable exit fact.
--    intent_id dedupes replays per tenant. Rows reference evidence by opaque ref
--    only; evidence text never lands here or in logs (FR-023).
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  jurisdiction varchar(12) NOT NULL CHECK (jurisdiction ~ '^[A-Z]{2}(-[A-Z0-9]{1,6})?$'),
  policy_kind text NOT NULL CHECK (policy_kind IN ('resignation', 'contract_end', 'retirement', 'death_closure')),
  version_no integer NOT NULL CHECK (version_no >= 1),
  rules jsonb NOT NULL CHECK (jsonb_typeof(rules) = 'object'),
  effective_from date NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_policy_versions_version_key UNIQUE (tenant_id, organization_id, jurisdiction, policy_kind, version_no),
  CONSTRAINT employment_policy_versions_id_tenant_key UNIQUE (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_employment_policy_versions_lookup
  ON public.employment_policy_versions (tenant_id, organization_id, jurisdiction, policy_kind, effective_from DESC, version_no DESC);

CREATE TABLE IF NOT EXISTS public.employment_transitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  transition_type text NOT NULL CHECK (transition_type IN ('resignation', 'contract_end', 'retirement', 'death_closure')),
  intent_id uuid NOT NULL,
  effective_date date NOT NULL,
  policy_version_id uuid NOT NULL,
  evidence_ref text NOT NULL CHECK (char_length(btrim(evidence_ref)) BETWEEN 1 AND 200),
  recorded_by uuid NOT NULL,
  verified_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_transitions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_transitions_policy_tenant_fk FOREIGN KEY (policy_version_id, tenant_id)
    REFERENCES public.employment_policy_versions (id, tenant_id) ON DELETE RESTRICT,
  -- A death closure is verified by someone other than the person recording it.
  CONSTRAINT employment_transitions_death_verified CHECK (
    transition_type <> 'death_closure' OR (verified_by IS NOT NULL AND verified_by <> recorded_by)
  )
);

CREATE INDEX IF NOT EXISTS idx_employment_transitions_staff
  ON public.employment_transitions (tenant_id, staff_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_employment_transitions_policy_fk
  ON public.employment_transitions (policy_version_id);

-- Policy versions and transition facts are append-only.
CREATE OR REPLACE FUNCTION public.employment_protected_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS employment_policy_versions_append_only ON public.employment_policy_versions;
CREATE TRIGGER employment_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.employment_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

DROP TRIGGER IF EXISTS employment_transitions_append_only ON public.employment_transitions;
CREATE TRIGGER employment_transitions_append_only
  BEFORE UPDATE OR DELETE ON public.employment_transitions
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_policy_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employment_transitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_policy_versions_deny_direct ON public.employment_policy_versions;
CREATE POLICY employment_policy_versions_deny_direct ON public.employment_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS employment_transitions_deny_direct ON public.employment_transitions;
CREATE POLICY employment_transitions_deny_direct ON public.employment_transitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
