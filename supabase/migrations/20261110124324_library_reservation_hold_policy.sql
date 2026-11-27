-- BP-LIBRARY-RESERVE-001 (US-23.4, FR-019, LB-07).
--
-- A library reservation expires after a hold period that a school publishes as a
-- versioned policy record. There is no default: a school with no published
-- version cannot create an allocation reservation, and a caller can no longer
-- supply the expiry. The reservation records the policy version that set its
-- expiry so the decision stays reproducible after a later version is published.
--
-- Expand-only: one new table and one nullable column on library_reservations.
-- Legacy reservations keep a NULL policy binding.
BEGIN;

CREATE TABLE IF NOT EXISTS public.library_reservation_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version >= 1),
  hold_hours INTEGER NOT NULL CHECK (hold_hours BETWEEN 1 AND 8760),
  published_by UUID NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT library_reservation_policy_versions_key UNIQUE (tenant_id, organization_id, version)
);

ALTER TABLE public.library_reservations
  ADD COLUMN IF NOT EXISTS policy_version_id UUID NULL
    REFERENCES public.library_reservation_policy_versions(id);

ALTER TABLE public.library_reservation_policy_versions ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.library_reservation_policy_versions FROM anon, authenticated;

DROP POLICY IF EXISTS library_reservation_policy_versions_deny_direct ON public.library_reservation_policy_versions;
CREATE POLICY library_reservation_policy_versions_deny_direct ON public.library_reservation_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
