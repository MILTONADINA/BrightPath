-- FR-008 (BP-BLUEPRINT-0753-001, feature 59): legal ownership changes only
-- through a separately requested and separately approved ownership transaction.
-- Custody handover (FR-007) and free-text location never change ownership.
--
-- Forward-only, expand. assets.legal_owner_organization_id records the school
-- that legally owns the asset (ownership sits at the leaf, O-59-2). It is backfilled
-- from the owning leaf at migration time, when custody and ownership still
-- coincide. From here on custody handovers move organization_id only.
--
-- Two append-only tables (BEFORE UPDATE OR DELETE raises, RLS on, anon and
-- authenticated denied):
--   asset_ownership_requests    a request, with the owner derived server-side
--   asset_ownership_transactions the approved change, approver distinct from requester

ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS legal_owner_organization_id UUID
    REFERENCES public.organizations(id);

UPDATE public.assets
  SET legal_owner_organization_id = organization_id
  WHERE legal_owner_organization_id IS NULL;

CREATE TABLE IF NOT EXISTS public.asset_ownership_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  from_organization_id UUID NOT NULL REFERENCES public.organizations(id),
  to_organization_id UUID NOT NULL REFERENCES public.organizations(id),
  requested_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_ownership_requests_distinct_owners_check
    CHECK (from_organization_id <> to_organization_id),
  CONSTRAINT asset_ownership_requests_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.asset_ownership_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES public.asset_ownership_requests(id) ON DELETE RESTRICT,
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  from_organization_id UUID NOT NULL REFERENCES public.organizations(id),
  to_organization_id UUID NOT NULL REFERENCES public.organizations(id),
  requested_by UUID NOT NULL,
  approved_by UUID NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_ownership_transactions_independent_approver_check
    CHECK (approved_by <> requested_by),
  CONSTRAINT asset_ownership_transactions_request_key UNIQUE (request_id),
  CONSTRAINT asset_ownership_transactions_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.asset_ownership_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_ownership_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.asset_ownership_requests FROM anon, authenticated;
REVOKE ALL ON public.asset_ownership_transactions FROM anon, authenticated;

CREATE POLICY asset_ownership_requests_deny_direct ON public.asset_ownership_requests
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY asset_ownership_transactions_deny_direct ON public.asset_ownership_transactions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.asset_ownership_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ASSET.OWNERSHIP.APPEND_ONLY: ownership records are never updated or deleted'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS asset_ownership_requests_no_update_delete ON public.asset_ownership_requests;
CREATE TRIGGER asset_ownership_requests_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_ownership_requests
  FOR EACH ROW EXECUTE FUNCTION public.asset_ownership_append_only();

DROP TRIGGER IF EXISTS asset_ownership_transactions_no_update_delete ON public.asset_ownership_transactions;
CREATE TRIGGER asset_ownership_transactions_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_ownership_transactions
  FOR EACH ROW EXECUTE FUNCTION public.asset_ownership_append_only();
