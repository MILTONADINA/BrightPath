-- BP-BOARDING-PLACE-001 / BP-BOARDING-PLACE-AC-001 (US-06.2 / FR-002):
-- placing a learner in a bed requires the BOARDING_PLACE capability, held
-- through an explicit assignment for a dormitory, never a role label
-- (INV-AUTHZ-001; CTO review 2026-11-10). A generic school role or an
-- availability count cannot assign a bed.
--
-- Expand-only, new table, same shape as boarding_welfare_assignments. Tenant
-- scoped: tenant_id plus the leaf organization_id, RLS enabled, deny-all for
-- client roles. The backend (service_role, which bypasses RLS) is the only
-- reader and writer and predicates tenant and school explicitly. Revocation
-- sets revoked_at; rows are never deleted, so the grant history is kept.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_placement_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  dormitory_id UUID NOT NULL REFERENCES public.dormitories(id) ON DELETE CASCADE,
  staff_user_id UUID NOT NULL,
  capability VARCHAR(24) NOT NULL,
  granted_by UUID NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT boarding_placement_assignments_capability_check
    CHECK (capability IN ('BOARDING_PLACE')),
  CONSTRAINT boarding_placement_assignments_revocation_check
    CHECK (revoked_at IS NULL OR revoked_at >= granted_at)
);

CREATE INDEX IF NOT EXISTS boarding_placement_assignments_lookup_idx
  ON public.boarding_placement_assignments (tenant_id, organization_id, dormitory_id, staff_user_id, capability);

ALTER TABLE public.boarding_placement_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_placement_assignments_deny_direct ON public.boarding_placement_assignments;
CREATE POLICY boarding_placement_assignments_deny_direct ON public.boarding_placement_assignments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_placement_assignments FROM anon, authenticated;

COMMIT;
