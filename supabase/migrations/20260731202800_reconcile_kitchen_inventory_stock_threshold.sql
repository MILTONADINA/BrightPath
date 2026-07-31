-- Reconcile the two historical kitchen_inventory definitions.
--
-- The baseline creates the table with reorder_level numeric(10,2).  The later
-- catering migration uses CREATE TABLE IF NOT EXISTS with an alternate
-- min_stock_level integer column, so on canonical history that CREATE is a
-- no-op while the catering stats query still reads min_stock_level.

BEGIN;

ALTER TABLE public.kitchen_inventory
  ADD COLUMN IF NOT EXISTS min_stock_level numeric(10, 2);

-- Normalize installations that were created from the alternate catering shape.
ALTER TABLE public.kitchen_inventory
  ALTER COLUMN min_stock_level TYPE numeric(10, 2)
  USING min_stock_level::numeric(10, 2);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'kitchen_inventory'
      AND column_name = 'reorder_level'
  ) THEN
    UPDATE public.kitchen_inventory
    SET min_stock_level = COALESCE(min_stock_level, reorder_level, 0)
    WHERE min_stock_level IS NULL;
  ELSE
    UPDATE public.kitchen_inventory
    SET min_stock_level = 0
    WHERE min_stock_level IS NULL;
  END IF;
END
$$;

ALTER TABLE public.kitchen_inventory
  ALTER COLUMN min_stock_level SET DEFAULT 0;

COMMENT ON COLUMN public.kitchen_inventory.min_stock_level IS
  'Low-stock threshold used by catering stats; backfilled from legacy reorder_level.';

COMMIT;
