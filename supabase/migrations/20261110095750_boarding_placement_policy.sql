-- BP-BOARDING-PLACE-001 (US-06.2 / FR-002): a placement is made under a
-- school's configured placement policy, with a reason and, where the policy
-- requires it, a safeguarding review note.
--
-- Expand-only. The policy is a versioned record with NO default (LB-07): until
-- a school configures it, a placement refuses with PLACEMENT_POLICY_NOT_
-- CONFIGURED. Each placement stores the policy version it was made under, so
-- a later policy change never rewrites history. The policy table is tenant-
-- and school-scoped, RLS on, deny-all to client roles; the backend is the only
-- reader and writer.
--
-- Data minimisation: the placement stores a short placement reason and an
-- optional safeguarding review note only; no welfare, health or conduct detail
-- is copied into the placement.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_placement_policy_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  version INTEGER NOT NULL,
  inclusive_placement_review BOOLEAN NOT NULL,
  safeguarding_review_required BOOLEAN NOT NULL,
  configured_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_placement_policy_versions_version_check CHECK (version >= 1),
  CONSTRAINT boarding_placement_policy_versions_version_key
    UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT boarding_placement_policy_versions_intent_key
    UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.boarding_placement_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_placement_policy_versions_deny_direct
  ON public.boarding_placement_policy_versions;
CREATE POLICY boarding_placement_policy_versions_deny_direct
  ON public.boarding_placement_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_placement_policy_versions FROM anon, authenticated;

ALTER TABLE public.bed_allocations
  ADD COLUMN IF NOT EXISTS placement_reason VARCHAR(500),
  ADD COLUMN IF NOT EXISTS placement_policy_version INTEGER,
  ADD COLUMN IF NOT EXISTS safeguarding_review_note VARCHAR(500);

COMMIT;
