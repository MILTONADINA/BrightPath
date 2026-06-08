-- The inventory_items table pre-existed in the remote DB with a different
-- (procurement-style) shape: organization_id/unit_of_measure/current_stock/
-- unit_cost/is_active, and NOT NULL item_code/category/unit_of_measure. It is
-- empty (0 rows), so we reconcile it to the portal InventoryItem contract
-- (apps/portal/src/lib/api/inventory.ts) non-destructively: add the contract
-- columns, backfill from the renamed legacy columns, and relax over-strict
-- NOT NULLs so a create with a minimal body (item_name + quantity) works.
-- Idempotent — safe to re-run and a no-op on a fresh DB created from the
-- companion 20260607193000_inventory_items.sql.

-- Contract columns the portal expects.
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS quantity   integer;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS unit       text;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS unit_price numeric;
ALTER TABLE public.inventory_items ADD COLUMN IF NOT EXISTS location   text;

-- Carry over any values from the legacy columns if they exist.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inventory_items'
               AND column_name='current_stock') THEN
    UPDATE public.inventory_items SET quantity = COALESCE(quantity, current_stock::integer) WHERE quantity IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inventory_items'
               AND column_name='unit_of_measure') THEN
    UPDATE public.inventory_items SET unit = COALESCE(unit, unit_of_measure) WHERE unit IS NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inventory_items'
               AND column_name='unit_cost') THEN
    UPDATE public.inventory_items SET unit_price = COALESCE(unit_price, unit_cost) WHERE unit_price IS NULL;
  END IF;
END $$;

ALTER TABLE public.inventory_items ALTER COLUMN quantity SET DEFAULT 0;
UPDATE public.inventory_items SET quantity = 0 WHERE quantity IS NULL;
ALTER TABLE public.inventory_items ALTER COLUMN quantity SET NOT NULL;

-- Relax legacy NOT NULLs the portal treats as optional (guarded so this is a
-- no-op on a fresh DB where these legacy columns don't exist).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='organization_id') THEN
    ALTER TABLE public.inventory_items ALTER COLUMN organization_id DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='inventory_items' AND column_name='unit_of_measure') THEN
    ALTER TABLE public.inventory_items ALTER COLUMN unit_of_measure DROP NOT NULL;
  END IF;
END $$;

ALTER TABLE public.inventory_items ALTER COLUMN item_code     DROP NOT NULL;
ALTER TABLE public.inventory_items ALTER COLUMN category      DROP NOT NULL;
ALTER TABLE public.inventory_items ALTER COLUMN reorder_level DROP NOT NULL;
ALTER TABLE public.inventory_items ALTER COLUMN reorder_level DROP DEFAULT;
