-- BP-BOARDING-OCCUPANCY-001 (US-06.3 / FR-003) and BP-BOARDING-RETURN-001
-- (US-06.8 / FR-008): human reconciliation of uncertain occupancy,
-- out-of-order transitions and overdue or discrepant returns.
--
-- Expand-only:
--  1. boarding_reconciliation_resolutions: append-only resolution facts.
--     Tenant-scoped (tenant_id plus the ADR-006 leaf organization_id), RLS
--     enabled, deny-all for client roles; the backend (service_role, which
--     bypasses RLS) is the only reader and writer and predicates tenant and
--     school explicitly. A resolution never edits an observation. A trigger
--     refuses UPDATE (DELETE is left to the tenant cascade, like
--     boarding_occupancy_observations).
--  2. boarding_return_discrepancies.kind admits DEPARTURE_AFTER_RETURN, so a
--     departure recorded after the return is retained for reconciliation
--     (spec edge case: both observations kept).
--  3. boarding_placement_assignments.capability admits BOARDING_OCCUPANCY,
--     the occupancy capability O-06-2 names as the only authority to resolve
--     an item. No grant row is created: deny by default.
--
-- Resolution vocabulary is the closed set of O-06-2. Widening it needs the
-- school safeguarding lead's signed policy (LB-07) and a new migration.
-- The free-text reason may hold welfare detail; it is returned only to
-- holders of WELFARE_READ for the dormitory and never copied to audit facts.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_reconciliation_resolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  item_source VARCHAR(32) NOT NULL,
  item_id UUID NOT NULL,
  learner_id UUID NOT NULL,
  dormitory_id UUID NOT NULL,
  version INTEGER NOT NULL,
  resolution VARCHAR(40) NOT NULL,
  closes_item BOOLEAN NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  intent_id UUID NOT NULL,
  effect_digest VARCHAR(64) NOT NULL,
  resolved_by UUID NOT NULL,
  resolved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_reconciliation_resolutions_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_reconciliation_resolutions_version_key
    UNIQUE (tenant_id, item_source, item_id, version),
  CONSTRAINT boarding_reconciliation_resolutions_source_check
    CHECK (item_source IN ('OCCUPANCY_OBSERVATION', 'RETURN_DISCREPANCY', 'OVERDUE_RETURN')),
  CONSTRAINT boarding_reconciliation_resolutions_resolution_check
    CHECK (resolution IN (
      'CONFIRMED_PRESENT',
      'CONFIRMED_ELSEWHERE_BY_PROCEDURE',
      'ESCALATED_TO_PHYSICAL_PROCEDURE'
    )),
  CONSTRAINT boarding_reconciliation_resolutions_closes_check
    CHECK (closes_item = (resolution <> 'ESCALATED_TO_PHYSICAL_PROCEDURE')),
  CONSTRAINT boarding_reconciliation_resolutions_version_check
    CHECK (version >= 1),
  CONSTRAINT boarding_reconciliation_resolutions_reason_check
    CHECK (length(btrim(reason)) > 0),
  CONSTRAINT boarding_reconciliation_resolutions_digest_check
    CHECK (effect_digest ~ '^[0-9a-f]{64}$')
);

-- At most one closing fact per item: a second close is a stale version.
CREATE UNIQUE INDEX IF NOT EXISTS boarding_reconciliation_resolutions_one_close_idx
  ON public.boarding_reconciliation_resolutions (tenant_id, item_source, item_id)
  WHERE closes_item;

CREATE INDEX IF NOT EXISTS boarding_reconciliation_resolutions_item_idx
  ON public.boarding_reconciliation_resolutions (tenant_id, organization_id, item_source, item_id, version);

CREATE OR REPLACE FUNCTION public.boarding_reconciliation_resolutions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'boarding reconciliation resolutions are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS boarding_reconciliation_resolutions_no_update
  ON public.boarding_reconciliation_resolutions;
CREATE TRIGGER boarding_reconciliation_resolutions_no_update
  BEFORE UPDATE ON public.boarding_reconciliation_resolutions
  FOR EACH ROW EXECUTE FUNCTION public.boarding_reconciliation_resolutions_append_only();

ALTER TABLE public.boarding_reconciliation_resolutions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_reconciliation_resolutions_deny_direct
  ON public.boarding_reconciliation_resolutions;
CREATE POLICY boarding_reconciliation_resolutions_deny_direct
  ON public.boarding_reconciliation_resolutions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_reconciliation_resolutions FROM anon, authenticated;

-- (2) A departure recorded after the return is retained as a discrepancy.
ALTER TABLE public.boarding_return_discrepancies
  DROP CONSTRAINT IF EXISTS boarding_return_discrepancies_kind_check;
ALTER TABLE public.boarding_return_discrepancies
  ADD CONSTRAINT boarding_return_discrepancies_kind_check
    CHECK (kind IN (
      'DUPLICATE_RETURN',
      'RETURN_WITHOUT_DEPARTURE',
      'RETURN_BEFORE_DEPARTURE',
      'DEPARTURE_AFTER_RETURN'
    ));

-- (3) The occupancy capability is held through an explicit dormitory grant.
ALTER TABLE public.boarding_placement_assignments
  DROP CONSTRAINT IF EXISTS boarding_placement_assignments_capability_check;
ALTER TABLE public.boarding_placement_assignments
  ADD CONSTRAINT boarding_placement_assignments_capability_check
    CHECK (capability IN ('BOARDING_PLACE', 'BOARDING_OCCUPANCY'));

COMMIT;
