-- FR-007 (BP-BLUEPRINT-0753-001, feature 59): custody transfer between schools is
-- a distinct, scoped handover. It records a release leg (source school) and a
-- receipt leg (destination school) over the exact base custody version. Legal
-- ownership is not touched here (FR-008 owns that).
--
-- Forward-only, expand. assets.custody_version is added with DEFAULT 1 so every
-- existing asset starts at the first custody version. A handover moves the
-- version by two: release is base+1, receipt is base+2, so
-- unique(asset_id, version_no) holds for both legs.
--
-- Both new tables are append-only (BEFORE UPDATE OR DELETE raises), RLS is on,
-- and anon/authenticated are denied. The backend (service_role) is the only
-- writer, and it writes every leg in one transaction with the custody CAS.

ALTER TABLE public.assets
  ADD COLUMN IF NOT EXISTS custody_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.assets
  ADD CONSTRAINT assets_custody_version_check CHECK (custody_version >= 1);

CREATE TABLE IF NOT EXISTS public.asset_custody_handovers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  base_custody_version INTEGER NOT NULL CHECK (base_custody_version >= 1),
  source_organization_id UUID NOT NULL REFERENCES public.organizations(id),
  destination_organization_id UUID NOT NULL REFERENCES public.organizations(id),
  receiver_ref UUID,
  reservation_ref VARCHAR(80),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_custody_handovers_distinct_leaves_check
    CHECK (source_organization_id <> destination_organization_id),
  CONSTRAINT asset_custody_handovers_tenant_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.asset_custody_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  version_no INTEGER NOT NULL CHECK (version_no >= 1),
  event_type TEXT NOT NULL CHECK (event_type IN ('RELEASED', 'RECEIVED')),
  handover_id UUID NOT NULL REFERENCES public.asset_custody_handovers(id) ON DELETE RESTRICT,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_custody_events_asset_version_key UNIQUE (asset_id, version_no)
);

ALTER TABLE public.asset_custody_handovers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_custody_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.asset_custody_handovers FROM anon, authenticated;
REVOKE ALL ON public.asset_custody_events FROM anon, authenticated;

CREATE POLICY asset_custody_handovers_deny_direct ON public.asset_custody_handovers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY asset_custody_events_deny_direct ON public.asset_custody_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.asset_custody_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ASSET.CUSTODY.APPEND_ONLY: custody records are never updated or deleted'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS asset_custody_handovers_no_update_delete ON public.asset_custody_handovers;
CREATE TRIGGER asset_custody_handovers_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_custody_handovers
  FOR EACH ROW EXECUTE FUNCTION public.asset_custody_append_only();

DROP TRIGGER IF EXISTS asset_custody_events_no_update_delete ON public.asset_custody_events;
CREATE TRIGGER asset_custody_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_custody_events
  FOR EACH ROW EXECUTE FUNCTION public.asset_custody_append_only();
