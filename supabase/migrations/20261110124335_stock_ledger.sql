-- FR-009, FR-011, FR-012, FR-017 (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001,
-- feature 59): stock is a ledger of signed movements, not a mutable balance.
--
-- Forward-only, expand. store_items.current_quantity stays as a legacy balance;
-- nothing here writes it. New tables (RLS on, tenant_id + school leaf
-- organization_id, quantities numeric(18,6) + unit, service_role-only):
--   stock_movements    append-only signed ledger, unique(tenant_id, intent_id)
--   stock_reservations HELD -> RELEASED | CONSUMED only, via state_version CAS
--   stock_counts       append-only physical counts (never change on-hand)
--   stock_variances    append-only, one per count with a non-zero difference
--   stock_corrections  append-only authorized correction, approver != requester
-- Append-only means a BEFORE UPDATE OR DELETE trigger raises, a BEFORE TRUNCATE
-- trigger raises, and no client role (and not service_role) holds UPDATE,
-- DELETE or TRUNCATE, so a backend defect cannot rewrite history.
--
-- store_items.asset_class_code is the item's class (FR-012). NULL is a legacy,
-- unclassified item and fails closed in the backend (no automatic mapping).

ALTER TABLE public.store_items
  ADD COLUMN IF NOT EXISTS asset_class_code TEXT;

ALTER TABLE public.store_items
  DROP CONSTRAINT IF EXISTS store_items_asset_class_code_check;
ALTER TABLE public.store_items
  ADD CONSTRAINT store_items_asset_class_code_check
    CHECK (asset_class_code IS NULL OR asset_class_code IN
      ('ORDINARY_FURNITURE', 'MEDICAL', 'LABORATORY', 'FOOD', 'HAZARDOUS'));

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  item_id UUID NOT NULL REFERENCES public.store_items(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  movement_type TEXT NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'ON_HAND',
  quantity NUMERIC(18,6) NOT NULL,
  unit TEXT NOT NULL,
  lot TEXT,
  serial TEXT,
  expiry DATE,
  source_ref TEXT,
  destination_ref TEXT,
  approved_by UUID,
  reason TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_movements_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT stock_movements_type_check CHECK (movement_type IN
    ('RECEIPT', 'RETURN', 'ISSUE', 'TRANSFER_IN', 'TRANSFER_OUT', 'DISPOSAL', 'ADJUSTMENT')),
  CONSTRAINT stock_movements_bucket_check CHECK (bucket IN
    ('ON_HAND', 'IN_TRANSIT', 'QUARANTINED')),
  CONSTRAINT stock_movements_quantity_nonzero_check CHECK (quantity <> 0),
  CONSTRAINT stock_movements_sign_check CHECK (
    (movement_type IN ('RECEIPT', 'RETURN', 'TRANSFER_IN') AND quantity > 0)
    OR (movement_type IN ('ISSUE', 'TRANSFER_OUT', 'DISPOSAL') AND quantity < 0)
    OR movement_type = 'ADJUSTMENT'
  ),
  CONSTRAINT stock_movements_reason_check CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  CONSTRAINT stock_movements_adjustment_approval_check CHECK (
    movement_type <> 'ADJUSTMENT' OR (approved_by IS NOT NULL AND approved_by <> created_by)
  )
);
CREATE INDEX IF NOT EXISTS idx_stock_movements_item
  ON public.stock_movements (tenant_id, organization_id, item_id, bucket);

CREATE TABLE IF NOT EXISTS public.stock_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  item_id UUID NOT NULL REFERENCES public.store_items(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  quantity NUMERIC(18,6) NOT NULL,
  unit TEXT NOT NULL,
  reason TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'HELD',
  state_version INTEGER NOT NULL DEFAULT 1,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolution_intent_id UUID,
  resolution_digest TEXT,
  resolved_by UUID,
  resolved_at TIMESTAMPTZ,
  consumed_movement_id UUID REFERENCES public.stock_movements(id),
  CONSTRAINT stock_reservations_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT stock_reservations_resolution_intent_key UNIQUE (tenant_id, resolution_intent_id),
  CONSTRAINT stock_reservations_state_check CHECK (state IN ('HELD', 'RELEASED', 'CONSUMED')),
  CONSTRAINT stock_reservations_quantity_check CHECK (quantity > 0),
  CONSTRAINT stock_reservations_resolution_shape_check CHECK (
    (state = 'HELD') = (resolved_by IS NULL AND resolved_at IS NULL AND resolution_intent_id IS NULL)
  ),
  CONSTRAINT stock_reservations_consumed_movement_check CHECK (
    (state = 'CONSUMED') = (consumed_movement_id IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_stock_reservations_item
  ON public.stock_reservations (tenant_id, organization_id, item_id, state);

CREATE TABLE IF NOT EXISTS public.stock_counts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  item_id UUID NOT NULL REFERENCES public.store_items(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  counted_quantity NUMERIC(18,6) NOT NULL,
  expected_on_hand NUMERIC(18,6) NOT NULL,
  unit TEXT NOT NULL,
  counted_by UUID NOT NULL,
  counted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_counts_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT stock_counts_quantity_check CHECK (counted_quantity >= 0)
);

CREATE TABLE IF NOT EXISTS public.stock_variances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  item_id UUID NOT NULL REFERENCES public.store_items(id) ON DELETE RESTRICT,
  count_id UUID NOT NULL REFERENCES public.stock_counts(id) ON DELETE RESTRICT,
  variance_quantity NUMERIC(18,6) NOT NULL,
  unit TEXT NOT NULL,
  opened_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_variances_count_key UNIQUE (count_id),
  CONSTRAINT stock_variances_nonzero_check CHECK (variance_quantity <> 0)
);

CREATE TABLE IF NOT EXISTS public.stock_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES public.organizations(id),
  item_id UUID NOT NULL REFERENCES public.store_items(id) ON DELETE RESTRICT,
  variance_id UUID NOT NULL REFERENCES public.stock_variances(id) ON DELETE RESTRICT,
  movement_id UUID NOT NULL REFERENCES public.stock_movements(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  requested_by UUID NOT NULL,
  approved_by UUID NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_corrections_variance_key UNIQUE (variance_id),
  CONSTRAINT stock_corrections_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT stock_corrections_independent_approver_check CHECK (approved_by <> requested_by)
);

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_counts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_variances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_corrections ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.stock_movements FROM anon, authenticated;
REVOKE ALL ON public.stock_reservations FROM anon, authenticated;
REVOKE ALL ON public.stock_counts FROM anon, authenticated;
REVOKE ALL ON public.stock_variances FROM anon, authenticated;
REVOKE ALL ON public.stock_corrections FROM anon, authenticated;

CREATE POLICY stock_movements_deny_direct ON public.stock_movements
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY stock_reservations_deny_direct ON public.stock_reservations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY stock_counts_deny_direct ON public.stock_counts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY stock_variances_deny_direct ON public.stock_variances
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY stock_corrections_deny_direct ON public.stock_corrections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- No UPDATE/DELETE/TRUNCATE for the backend role on the append-only tables; a
-- reservation may be UPDATEd (HELD -> RELEASED | CONSUMED) but never deleted.
REVOKE UPDATE, DELETE, TRUNCATE ON public.stock_movements FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.stock_counts FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.stock_variances FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.stock_corrections FROM service_role;
REVOKE DELETE, TRUNCATE ON public.stock_reservations FROM service_role;

CREATE OR REPLACE FUNCTION public.stock_ledger_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'STOCK.LEDGER.APPEND_ONLY: % rows are never updated, deleted or truncated', TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS stock_movements_no_update_delete ON public.stock_movements;
CREATE TRIGGER stock_movements_no_update_delete
  BEFORE UPDATE OR DELETE ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.stock_ledger_append_only();
DROP TRIGGER IF EXISTS stock_movements_no_truncate ON public.stock_movements;
CREATE TRIGGER stock_movements_no_truncate
  BEFORE TRUNCATE ON public.stock_movements
  FOR EACH STATEMENT EXECUTE FUNCTION public.stock_ledger_append_only();

DROP TRIGGER IF EXISTS stock_counts_no_update_delete ON public.stock_counts;
CREATE TRIGGER stock_counts_no_update_delete
  BEFORE UPDATE OR DELETE ON public.stock_counts
  FOR EACH ROW EXECUTE FUNCTION public.stock_ledger_append_only();
DROP TRIGGER IF EXISTS stock_counts_no_truncate ON public.stock_counts;
CREATE TRIGGER stock_counts_no_truncate
  BEFORE TRUNCATE ON public.stock_counts
  FOR EACH STATEMENT EXECUTE FUNCTION public.stock_ledger_append_only();

DROP TRIGGER IF EXISTS stock_variances_no_update_delete ON public.stock_variances;
CREATE TRIGGER stock_variances_no_update_delete
  BEFORE UPDATE OR DELETE ON public.stock_variances
  FOR EACH ROW EXECUTE FUNCTION public.stock_ledger_append_only();
DROP TRIGGER IF EXISTS stock_variances_no_truncate ON public.stock_variances;
CREATE TRIGGER stock_variances_no_truncate
  BEFORE TRUNCATE ON public.stock_variances
  FOR EACH STATEMENT EXECUTE FUNCTION public.stock_ledger_append_only();

DROP TRIGGER IF EXISTS stock_corrections_no_update_delete ON public.stock_corrections;
CREATE TRIGGER stock_corrections_no_update_delete
  BEFORE UPDATE OR DELETE ON public.stock_corrections
  FOR EACH ROW EXECUTE FUNCTION public.stock_ledger_append_only();
DROP TRIGGER IF EXISTS stock_corrections_no_truncate ON public.stock_corrections;
CREATE TRIGGER stock_corrections_no_truncate
  BEFORE TRUNCATE ON public.stock_corrections
  FOR EACH STATEMENT EXECUTE FUNCTION public.stock_ledger_append_only();

-- A reservation moves only HELD -> RELEASED or HELD -> CONSUMED, once, with
-- state_version + 1; everything else on the row is immutable. This is what
-- makes a hold counted once.
CREATE OR REPLACE FUNCTION public.stock_reservations_transition_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'STOCK.RESERVATION.RETAINED: reservations are never deleted'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.state <> 'HELD' THEN
    RAISE EXCEPTION 'STOCK.RESERVATION.TERMINAL: a % reservation cannot change', OLD.state
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state NOT IN ('RELEASED', 'CONSUMED') THEN
    RAISE EXCEPTION 'STOCK.RESERVATION.TRANSITION: HELD moves only to RELEASED or CONSUMED'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.state_version <> OLD.state_version + 1 THEN
    RAISE EXCEPTION 'STOCK.RESERVATION.STALE: state_version must advance by one'
      USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW.tenant_id, NEW.organization_id, NEW.item_id, NEW.quantity, NEW.unit,
      NEW.intent_id, NEW.intent_digest, NEW.reason, NEW.created_by, NEW.created_at)
     IS DISTINCT FROM
     (OLD.tenant_id, OLD.organization_id, OLD.item_id, OLD.quantity, OLD.unit,
      OLD.intent_id, OLD.intent_digest, OLD.reason, OLD.created_by, OLD.created_at) THEN
    RAISE EXCEPTION 'STOCK.RESERVATION.IMMUTABLE: only the resolution columns may change'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stock_reservations_transition ON public.stock_reservations;
CREATE TRIGGER stock_reservations_transition
  BEFORE UPDATE OR DELETE ON public.stock_reservations
  FOR EACH ROW EXECUTE FUNCTION public.stock_reservations_transition_guard();
DROP TRIGGER IF EXISTS stock_reservations_no_truncate ON public.stock_reservations;
CREATE TRIGGER stock_reservations_no_truncate
  BEFORE TRUNCATE ON public.stock_reservations
  FOR EACH STATEMENT EXECUTE FUNCTION public.stock_ledger_append_only();

-- One exact unit per item (FR-012): a movement, reservation or count whose unit
-- is not the item's unit, or whose item has no unit, is refused, and the row
-- must sit in the item's own tenant and school.
CREATE OR REPLACE FUNCTION public.stock_unit_matches_item()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  item_unit TEXT;
  item_tenant UUID;
  item_org UUID;
BEGIN
  SELECT i.unit, i.tenant_id, i.organization_id
    INTO item_unit, item_tenant, item_org
    FROM public.store_items i WHERE i.id = NEW.item_id;
  IF NOT FOUND OR item_tenant IS DISTINCT FROM NEW.tenant_id
     OR item_org IS DISTINCT FROM NEW.organization_id THEN
    RAISE EXCEPTION 'STOCK.ITEM.SCOPE: the item is not in this tenant and school'
      USING ERRCODE = 'check_violation';
  END IF;
  IF item_unit IS NULL OR btrim(item_unit) = '' THEN
    RAISE EXCEPTION 'STOCK.UNIT.MISSING: the item has no unit of measure'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.unit IS DISTINCT FROM item_unit THEN
    RAISE EXCEPTION 'STOCK.UNIT.MISMATCH: % is not the item unit %', NEW.unit, item_unit
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stock_movements_unit_guard ON public.stock_movements;
CREATE TRIGGER stock_movements_unit_guard
  BEFORE INSERT ON public.stock_movements
  FOR EACH ROW EXECUTE FUNCTION public.stock_unit_matches_item();
DROP TRIGGER IF EXISTS stock_reservations_unit_guard ON public.stock_reservations;
CREATE TRIGGER stock_reservations_unit_guard
  BEFORE INSERT ON public.stock_reservations
  FOR EACH ROW EXECUTE FUNCTION public.stock_unit_matches_item();
DROP TRIGGER IF EXISTS stock_counts_unit_guard ON public.stock_counts;
CREATE TRIGGER stock_counts_unit_guard
  BEFORE INSERT ON public.stock_counts
  FOR EACH ROW EXECUTE FUNCTION public.stock_unit_matches_item();
