-- BP-BOARDING-OCCUPANCY-001 (US-06.3 / FR-003): physical occupancy is recorded
-- as observations, separate from placement and granted leave. A placement or a
-- leave row never proves presence or absence.
--
-- Expand-only, new append-only table. Tenant-scoped: tenant_id plus the leaf
-- school organization_id, RLS enabled, deny-all for client roles. The backend
-- (service_role, which bypasses RLS) is the only reader and writer and
-- predicates tenant and school explicitly.
--
-- Append-only: an observation is never updated. A trigger refuses UPDATE, so a
-- contested observation stays listed for reconciliation (it is never edited).
-- Duplicate roll-forward inserts a row without changing the projected state.
--
-- Data minimisation (FR-013): a location label and a physical state only. No
-- welfare, health, conduct or contact detail.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_occupancy_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  location VARCHAR(120) NOT NULL,
  physical_state VARCHAR(20) NOT NULL,
  observed_at TIMESTAMPTZ NOT NULL,
  observed_by UUID NOT NULL,
  uncertain BOOLEAN NOT NULL DEFAULT false,
  intent_id UUID NOT NULL,
  effect_digest VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_occupancy_observations_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_occupancy_observations_state_check
    CHECK (physical_state IN ('PRESENT', 'ABSENT')),
  CONSTRAINT boarding_occupancy_observations_location_check
    CHECK (length(btrim(location)) > 0),
  CONSTRAINT boarding_occupancy_observations_digest_check
    CHECK (effect_digest ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS boarding_occupancy_observations_student_idx
  ON public.boarding_occupancy_observations (tenant_id, student_id, observed_at DESC);

CREATE OR REPLACE FUNCTION public.boarding_occupancy_observations_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'boarding occupancy observations are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS boarding_occupancy_observations_no_update
  ON public.boarding_occupancy_observations;
CREATE TRIGGER boarding_occupancy_observations_no_update
  BEFORE UPDATE ON public.boarding_occupancy_observations
  FOR EACH ROW EXECUTE FUNCTION public.boarding_occupancy_observations_append_only();

ALTER TABLE public.boarding_occupancy_observations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_occupancy_observations_deny_direct
  ON public.boarding_occupancy_observations;
CREATE POLICY boarding_occupancy_observations_deny_direct
  ON public.boarding_occupancy_observations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_occupancy_observations FROM anon, authenticated;

COMMIT;
