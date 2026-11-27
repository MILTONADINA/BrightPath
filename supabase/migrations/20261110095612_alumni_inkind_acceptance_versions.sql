-- BPB-ALUMNI-CONTRIBUTION-MODEL (features/feature-44-alumni-contribution-model.md)
-- US-44.4 / FR-008 (in-kind acceptance) and the approved valuation policy it cites.
--
-- 1. valuation_policy_versions: the approved in-kind valuation/acceptance policy
--    per leaf school. Values are supplied by the school and counsel (LB-08), never
--    by BrightPath, so the table has NO seeded rows and no default. Until a row is
--    approved for a school, acceptance is refused with valuation_policy_required.
-- 2. in_kind_acceptance_versions: one append-only, versioned acceptance per
--    in-kind family record. Each version cites the policy version it was made
--    under. Corrections append a new version; earlier versions are never edited.
--
-- Both tables are tenant-scoped (tenant_id) and have RLS enabled.

-- ============================================================
-- valuation_policy_versions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.valuation_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version_no integer NOT NULL CHECK (version_no > 0),
  policy_reference text NOT NULL CHECK (length(policy_reference) BETWEEN 1 AND 255),
  approved_by_user_id uuid,
  approved_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valuation_policy_versions_one_per_version UNIQUE (tenant_id, organization_id, version_no)
);

CREATE INDEX IF NOT EXISTS idx_valuation_policy_versions_tenant
  ON public.valuation_policy_versions (tenant_id);

ALTER TABLE public.valuation_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "valuation_policy_versions_select_tenant" ON public.valuation_policy_versions;
CREATE POLICY "valuation_policy_versions_select_tenant" ON public.valuation_policy_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "valuation_policy_versions_insert_tenant" ON public.valuation_policy_versions;
CREATE POLICY "valuation_policy_versions_insert_tenant" ON public.valuation_policy_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "valuation_policy_versions_delete_tenant" ON public.valuation_policy_versions;
CREATE POLICY "valuation_policy_versions_delete_tenant" ON public.valuation_policy_versions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- in_kind_acceptance_versions
-- ============================================================
CREATE TABLE IF NOT EXISTS public.in_kind_acceptance_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE CASCADE,
  version_no integer NOT NULL CHECK (version_no > 0),
  valuation_policy_version_id uuid NOT NULL REFERENCES public.valuation_policy_versions(id) ON DELETE RESTRICT,
  accepted_by_user_id uuid,
  custody_outcome text NOT NULL DEFAULT 'pending' CHECK (
    custody_outcome IN ('pending', 'received', 'partially_received', 'not_received')
  ),
  intent_id text NOT NULL CHECK (length(intent_id) BETWEEN 1 AND 128),
  accepted_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT in_kind_acceptance_versions_one_per_version UNIQUE (contribution_family_id, version_no),
  CONSTRAINT in_kind_acceptance_versions_intent UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_in_kind_acceptance_versions_tenant
  ON public.in_kind_acceptance_versions (tenant_id);

ALTER TABLE public.in_kind_acceptance_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "in_kind_acceptance_versions_select_tenant" ON public.in_kind_acceptance_versions;
CREATE POLICY "in_kind_acceptance_versions_select_tenant" ON public.in_kind_acceptance_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "in_kind_acceptance_versions_insert_tenant" ON public.in_kind_acceptance_versions;
CREATE POLICY "in_kind_acceptance_versions_insert_tenant" ON public.in_kind_acceptance_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "in_kind_acceptance_versions_delete_tenant" ON public.in_kind_acceptance_versions;
CREATE POLICY "in_kind_acceptance_versions_delete_tenant" ON public.in_kind_acceptance_versions
  FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
