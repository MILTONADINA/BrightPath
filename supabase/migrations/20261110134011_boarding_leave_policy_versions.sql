-- BP-BOARDING-LEAVE-APPROVE-001 / BP-BOARDING-LEAVE-APPROVE-AC-001 (US-06.5 / FR-005):
-- leave decisions are judged under a LEAVE policy version. It is a separate
-- versioned record from the placement policy (BP-BOARDING-PLACE-001): two
-- different school policies must not share one version sequence (CTO review
-- 2026-11-10). policy_reference points at the school's signed leave policy
-- document (LB-07); the platform stores the reference, never invents values.
--
-- Expand-only, new table. Tenant scoped: tenant_id plus the leaf
-- organization_id, RLS enabled, deny-all for client roles. No default: a school
-- with no published version refuses leave approval (LB-07).

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_leave_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  version INTEGER NOT NULL,
  policy_reference VARCHAR(120) NOT NULL,
  configured_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_leave_policy_versions_version_check
    CHECK (version > 0),
  CONSTRAINT boarding_leave_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT boarding_leave_policy_versions_intent_key
    UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.boarding_leave_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_leave_policy_versions_deny_direct ON public.boarding_leave_policy_versions;
CREATE POLICY boarding_leave_policy_versions_deny_direct ON public.boarding_leave_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_leave_policy_versions FROM anon, authenticated;

COMMIT;
