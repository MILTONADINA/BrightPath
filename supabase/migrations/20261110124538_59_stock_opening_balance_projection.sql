-- FR-009, FR-011 (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001, feature 59):
-- store_items.current_quantity becomes a projection of the stock ledger.
--
-- Data Model, "Existing tables": the backfill creates one opening movement per
-- item with reason OPENING_BALANCE; no cross-currency conversion (quantities
-- only, no money moves here).
--
-- Rules of this backfill (forward-only, expand step; no table or policy is
-- created, so RLS is unchanged: stock_movements already has RLS enabled and a
-- deny-direct policy from 20261110172217_stock_ledger.sql):
--   * one RECEIPT movement in the ON_HAND bucket per store_items row whose
--     current_quantity is positive, quantity = current_quantity exactly
--     (DECIMAL(10,2) widens into NUMERIC(18,6) without rounding), unit = the
--     item's own unit, reason = 'OPENING_BALANCE';
--   * the intent_id is derived from (tenant_id, item id) only, so a replay of
--     this migration (or a second run on a restored copy) can never add a
--     second opening movement: ON CONFLICT (tenant_id, intent_id) DO NOTHING;
--   * an item that already carries any ON_HAND movement is left alone, so an
--     item that moved on the ledger before this backfill is never double
--     counted; the reconciliation job reports it if its projection disagrees;
--   * an item with no school (organization_id IS NULL), no unit, a zero
--     balance or a negative balance gets no opening movement. A zero balance
--     already equals the empty ledger; the others cannot be represented by a
--     signed RECEIPT and are left for the "Stock projection mismatch" runbook
--     (freeze, replay, compare, append an authorized correction), which the
--     reconciliation job pages on;
--   * every opening movement gets its audit_logs row in the same statement.
--
-- created_by: the backfill has no human actor. The nil UUID is the migration
-- actor; the audit row says event asset.stock.opening_balance.backfilled.
--
-- Reverse (manual, owner-run; the ledger is append-only, so the trigger must
-- be disabled by an owner inside one transaction):
--   BEGIN;
--   ALTER TABLE public.stock_movements DISABLE TRIGGER stock_movements_no_update_delete;
--   DELETE FROM public.stock_movements
--    WHERE reason = 'OPENING_BALANCE'
--      AND created_by = '00000000-0000-0000-0000-000000000000'::uuid
--      AND intent_digest LIKE 'opening-balance:%';
--   ALTER TABLE public.stock_movements ENABLE TRIGGER stock_movements_no_update_delete;
--   COMMIT;

WITH candidates AS (
  SELECT i.id,
         i.tenant_id,
         i.organization_id,
         i.unit,
         i.current_quantity
    FROM public.store_items i
   WHERE i.organization_id IS NOT NULL
     AND i.unit IS NOT NULL
     AND btrim(i.unit) <> ''
     AND i.current_quantity > 0
     AND NOT EXISTS (
       SELECT 1
         FROM public.stock_movements m
        WHERE m.tenant_id = i.tenant_id
          AND m.organization_id = i.organization_id
          AND m.item_id = i.id
          AND m.bucket = 'ON_HAND'
     )
),
inserted AS (
  INSERT INTO public.stock_movements
    (tenant_id, organization_id, item_id, intent_id, intent_digest,
     movement_type, bucket, quantity, unit, reason, created_by)
  SELECT c.tenant_id,
         c.organization_id,
         c.id,
         md5('feature59:opening-balance:' || c.tenant_id::text || ':' || c.id::text)::uuid,
         'opening-balance:' || md5(c.id::text || ':' || c.current_quantity::text || ':' || c.unit),
         'RECEIPT',
         'ON_HAND',
         c.current_quantity::numeric(18,6),
         c.unit,
         'OPENING_BALANCE',
         '00000000-0000-0000-0000-000000000000'::uuid
    FROM candidates c
  ON CONFLICT (tenant_id, intent_id) DO NOTHING
  RETURNING id, tenant_id, organization_id, item_id, quantity, unit
)
INSERT INTO public.audit_logs
  (tenant_id, school_id, user_id, action, resource_type, resource_id, changes, status)
SELECT ins.tenant_id,
       ins.organization_id,
       NULL,
       'CREATE',
       'StockMovement',
       ins.id,
       jsonb_build_object(
         'event', 'asset.stock.opening_balance.backfilled',
         'reason', 'OPENING_BALANCE',
         'item_id', ins.item_id,
         'quantity', ins.quantity::text,
         'unit', ins.unit
       ),
       'success'
  FROM inserted ins;
