-- FR-004 / FR-005 (BP-BLUEPRINT-0751-001, feature 59, US-59.2): an asset is
-- bound to an append-only acquisition record and to versioned condition and
-- location records.
--
-- asset_acquisitions: acquisition transaction ref, exact purchase money
--   (numeric(18,4) + char(3) currency on the same row), warranty and the
--   evidence reference. Evidence is a private file referenced by id only
--   (OWNER-FILE-001 keeps the file lifecycle disabled, so it is a typed
--   reference until files ship); there is no URL column of any kind.
-- asset_condition_events: condition and location change only by appending a
--   version. unique(asset_id, version_no) plus base_version = version_no - 1 is
--   the compare-and-set: two writers on the same base cannot both commit.
--   asset_custody_events (another migration) is not touched.
--
-- Both tables are tenant-scoped and school-leaf scoped (organization_id is the
-- asset's leaf when the row was written). RLS is on with a deny-direct policy
-- for client roles and no client grant; only the backend (service_role)
-- writes. Rows are append-only (BEFORE UPDATE OR DELETE raises).
--
-- Backfill (expand step, no cross-currency conversion):
--   * one acquisition per existing asset from its purchase_* columns. The money
--     is copied as-is; a NULL currency stays NULL and means "unknown", never a
--     default. Source is BACKFILL and created_by is NULL (no human actor).
--   * one OPENING condition version (version_no 1) per existing asset from its
--     legacy condition/location columns.
-- assets.condition and assets.location stay as read-only legacy projections
-- written only by the backend in the same transaction as a new version.
--
-- Reverse script (contract step only; destroys the history recorded here):
--   DROP TRIGGER IF EXISTS asset_condition_events_no_update_delete
--     ON public.asset_condition_events;
--   DROP TRIGGER IF EXISTS asset_acquisitions_no_update_delete
--     ON public.asset_acquisitions;
--   DROP FUNCTION IF EXISTS public.asset_evidence_append_only();
--   DROP TABLE IF EXISTS public.asset_condition_events;
--   DROP TABLE IF EXISTS public.asset_acquisitions;

CREATE TABLE IF NOT EXISTS public.asset_acquisitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  acquisition_ref VARCHAR(120),
  acquired_on DATE,
  supplier VARCHAR(255),
  purchase_amount NUMERIC(18, 4),
  currency CHAR(3),
  warranty_expiry DATE,
  evidence_file_id UUID,
  source TEXT NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_acquisitions_source_check
    CHECK (source IN ('REGISTRATION', 'BACKFILL')),
  CONSTRAINT asset_acquisitions_actor_check
    CHECK (source = 'BACKFILL' OR created_by IS NOT NULL),
  CONSTRAINT asset_acquisitions_amount_check
    CHECK (purchase_amount IS NULL OR purchase_amount >= 0),
  CONSTRAINT asset_acquisitions_currency_format_check
    CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  -- A new registration never records money without its currency; only the
  -- backfill may carry a legacy amount whose currency is unknown (NULL).
  CONSTRAINT asset_acquisitions_money_has_currency_check
    CHECK (source = 'BACKFILL' OR purchase_amount IS NULL OR currency IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_asset_acquisitions_asset
  ON public.asset_acquisitions (tenant_id, asset_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.asset_condition_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  asset_id UUID NOT NULL REFERENCES public.assets(id) ON DELETE RESTRICT,
  version_no INTEGER NOT NULL CHECK (version_no >= 1),
  base_version INTEGER,
  event_type TEXT NOT NULL,
  condition VARCHAR(50),
  location VARCHAR(255),
  reason VARCHAR(500),
  intent_id UUID,
  intent_digest TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT asset_condition_events_asset_version_key
    UNIQUE (asset_id, version_no),
  CONSTRAINT asset_condition_events_tenant_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT asset_condition_events_type_check
    CHECK (event_type IN ('OPENING', 'CHANGED')),
  -- OPENING is version 1 with no base; CHANGED is exactly one past its base.
  CONSTRAINT asset_condition_events_version_chain_check
    CHECK (
      (event_type = 'OPENING' AND version_no = 1 AND base_version IS NULL)
      OR (event_type = 'CHANGED' AND base_version >= 0
          AND version_no = base_version + 1)
    ),
  -- A CHANGED version is a client intent: it carries its idempotency binding
  -- and its actor.
  CONSTRAINT asset_condition_events_intent_check
    CHECK (
      event_type = 'OPENING'
      OR (intent_id IS NOT NULL AND intent_digest IS NOT NULL
          AND created_by IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_asset_condition_events_tenant_asset
  ON public.asset_condition_events (tenant_id, asset_id, version_no);

ALTER TABLE public.asset_acquisitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asset_condition_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.asset_acquisitions FROM anon, authenticated;
REVOKE ALL ON public.asset_condition_events FROM anon, authenticated;

CREATE POLICY asset_acquisitions_deny_direct ON public.asset_acquisitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE POLICY asset_condition_events_deny_direct ON public.asset_condition_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.asset_evidence_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'ASSET.EVIDENCE.APPEND_ONLY: acquisition and condition records are never updated or deleted'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS asset_acquisitions_no_update_delete
  ON public.asset_acquisitions;
CREATE TRIGGER asset_acquisitions_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_acquisitions
  FOR EACH ROW EXECUTE FUNCTION public.asset_evidence_append_only();

DROP TRIGGER IF EXISTS asset_condition_events_no_update_delete
  ON public.asset_condition_events;
CREATE TRIGGER asset_condition_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.asset_condition_events
  FOR EACH ROW EXECUTE FUNCTION public.asset_evidence_append_only();

-- Backfill: one acquisition per existing asset, copied without conversion.
INSERT INTO public.asset_acquisitions (
  tenant_id, organization_id, asset_id, acquired_on, supplier,
  purchase_amount, currency, warranty_expiry, source, created_by
)
SELECT a.tenant_id, a.organization_id, a.id, a.purchase_date, a.supplier,
       a.purchase_price, a.purchase_currency, a.warranty_expiry, 'BACKFILL', NULL
  FROM public.assets a
 WHERE NOT EXISTS (
   SELECT 1 FROM public.asset_acquisitions q
    WHERE q.tenant_id = a.tenant_id AND q.asset_id = a.id
 );

-- Backfill: the opening condition/location version per existing asset.
INSERT INTO public.asset_condition_events (
  tenant_id, organization_id, asset_id, version_no, base_version, event_type,
  condition, location, created_by
)
SELECT a.tenant_id, a.organization_id, a.id, 1, NULL, 'OPENING',
       a.condition, a.location, NULL
  FROM public.assets a
 WHERE NOT EXISTS (
   SELECT 1 FROM public.asset_condition_events e
    WHERE e.asset_id = a.id
 );
