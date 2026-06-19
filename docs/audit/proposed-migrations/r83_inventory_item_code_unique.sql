-- R83 inventory item_code idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place
-- in supabase/migrations/; a file there auto-applies on deploy). Backs the
-- application-level duplicate guard added in
-- AssetInventoryService.create (R83): when an item_code is supplied, the service
-- now findFirst()s on (tenant_id, item_code) and throws 409 ConflictException on
-- a hit. Two concurrent creates on separate connections can still each pass that
-- check before either commits (TOCTOU). This partial unique index closes the
-- residual race: the second commit fails with P2002.
--
-- Partial on item_code IS NOT NULL because item_code is nullable and many items
-- carry no SKU — those code-less rows must not collide with each other. Only one
-- row per (tenant, item_code) is enforced when a code is present.
--
-- Pre-flight de-dup audit (must return 0 rows before the CREATE; if not, retire
-- or re-code the older duplicate rows first):
--   SELECT tenant_id, item_code, count(*)
--     FROM public.inventory_items
--     WHERE item_code IS NOT NULL AND btrim(item_code) <> ''
--     GROUP BY 1, 2 HAVING count(*) > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_inventory_items_tenant_item_code
  ON public.inventory_items (tenant_id, item_code)
  WHERE item_code IS NOT NULL;
