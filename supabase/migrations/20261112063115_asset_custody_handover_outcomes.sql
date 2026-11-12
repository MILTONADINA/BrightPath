-- FR-007 (BP-BLUEPRINT-0753-001, feature 59, US-59.2): rejected, cancelled and
-- indeterminate custody-handover outcomes stay explicit under replay.
--
-- One final outcome per handover: unique(tenant_id, handover_id). One outcome
-- per intent: unique(tenant_id, intent_id), so a replay returns the stored row
-- and a changed payload is refused by the backend digest check. Legal ownership
-- is never touched by an outcome (FR-008 owns that).
--
-- The table is tenant-scoped and school-leaf scoped (organization_id is the
-- handover's destination leaf, the current custody holder). RLS is on with a
-- deny-direct policy for client roles; only the backend (service_role) writes.
-- Rows are append-only (BEFORE UPDATE OR DELETE raises).
--
-- Forward-only, expand. Reverse, if ever needed:
--   DROP TRIGGER IF EXISTS asset_custody_handover_outcomes_no_update_delete
--     ON public.asset_custody_handover_outcomes;
--   DROP FUNCTION IF EXISTS public.asset_custody_handover_outcomes_append_only();
--   DROP TABLE IF EXISTS public.asset_custody_handover_outcomes;

CREATE TABLE IF NOT EXISTS public.asset_custody_handover_outcomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  handover_id UUID NOT NULL
    REFERENCES public.asset_custody_handovers(id) ON DELETE RESTRICT,
  outcome TEXT NOT NULL
    CHECK (outcome IN ('REJECTED', 'CANCELLED', 'INDETERMINATE')),
  reason VARCHAR(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_custody_handover_outcomes_tenant_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_custody_handover_outcomes_tenant_handover_key
    UNIQUE (tenant_id, handover_id)
);

ALTER TABLE public.asset_custody_handover_outcomes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.asset_custody_handover_outcomes FROM anon, authenticated;

CREATE POLICY asset_custody_handover_outcomes_deny_direct
  ON public.asset_custody_handover_outcomes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.asset_custody_handover_outcomes_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ASSET.CUSTODY.APPEND_ONLY: handover outcomes are never updated or deleted'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS asset_custody_handover_outcomes_no_update_delete
  ON public.asset_custody_handover_outcomes;
CREATE TRIGGER asset_custody_handover_outcomes_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_custody_handover_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.asset_custody_handover_outcomes_append_only();
