-- FR-002 / US-60.2 (feature 60, conduct and due process).
-- An emergency protective measure may only be recorded by an actor who holds the
-- conduct safety capability for the learner's school. The capability is a
-- school-scoped assignment row, never a role label and never a client-supplied
-- identifier. Revocation sets revoked_at; assignment rows are not deleted.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_safety_assignments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id           uuid NOT NULL,
  capability        text NOT NULL CHECK (capability = 'conduct_safety_authority'),
  granted_by        uuid,
  granted_at        timestamptz NOT NULL DEFAULT now(),
  revoked_at        timestamptz,
  CONSTRAINT conduct_safety_assignments_grant_key
    UNIQUE (tenant_id, organization_id, user_id, capability)
);

CREATE INDEX IF NOT EXISTS idx_conduct_safety_assignments_user
  ON public.conduct_safety_assignments (tenant_id, user_id);

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer and predicates every query on tenant and school.
ALTER TABLE public.conduct_safety_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_safety_assignments_deny_direct ON public.conduct_safety_assignments;
CREATE POLICY conduct_safety_assignments_deny_direct ON public.conduct_safety_assignments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
