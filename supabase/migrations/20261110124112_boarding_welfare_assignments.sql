-- BP-BOARDING-WELFARE-001 / BP-BOARDING-WELFARE-AC-001 (US-06.9 / FR-009):
-- welfare access is a capability held through an explicit assignment for a
-- dormitory, never a role label (INV-AUTHZ-001; CTO decision 2026-11-10).
-- A matron or welfare officer receives WELFARE_READ / WELFARE_WRITE by an
-- assignment row; the learner's placement dormitory decides which learners.
--
-- Expand-only, new table. Tenant-scoped: tenant_id plus the leaf
-- organization_id, RLS enabled, deny-all for client roles. The backend
-- (service_role, which bypasses RLS) is the only reader and writer and
-- predicates tenant and school explicitly. Revocation sets revoked_at; rows
-- are never deleted, so the grant history is kept.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_welfare_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  dormitory_id UUID NOT NULL REFERENCES public.dormitories(id) ON DELETE CASCADE,
  staff_user_id UUID NOT NULL,
  capability VARCHAR(24) NOT NULL,
  granted_by UUID NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT boarding_welfare_assignments_capability_check
    CHECK (capability IN ('WELFARE_READ', 'WELFARE_WRITE')),
  CONSTRAINT boarding_welfare_assignments_revocation_check
    CHECK (revoked_at IS NULL OR revoked_at >= granted_at)
);

CREATE INDEX IF NOT EXISTS boarding_welfare_assignments_lookup_idx
  ON public.boarding_welfare_assignments (tenant_id, organization_id, dormitory_id, staff_user_id, capability);

ALTER TABLE public.boarding_welfare_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_welfare_assignments_deny_direct ON public.boarding_welfare_assignments;
CREATE POLICY boarding_welfare_assignments_deny_direct ON public.boarding_welfare_assignments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_welfare_assignments FROM anon, authenticated;

COMMIT;
