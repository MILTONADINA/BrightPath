-- Inventory items (admin "/admin/inventory" board). The portal InventoryItem
-- type (apps/portal/src/lib/api/inventory.ts) defines the canonical shape.
-- Tenant-scoped with the same RLS pattern as the rest of the schema
-- (get_user_tenant_id() OR is_platform_admin(), FOR ALL). Served by the backend
-- /assets/inventory endpoints; tenant_id is resolved from the JWT, never trusted
-- from the client.
--
-- NOTE: a procurement-style inventory_items table pre-existed in the remote DB
-- (empty). This CREATE is a no-op there; the companion migration
-- 20260607193100_inventory_items_align_portal_contract.sql reconciles that
-- legacy table to the portal contract. On a fresh DB this block creates the
-- contract shape directly.

CREATE TABLE IF NOT EXISTS public.inventory_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_name     text NOT NULL,
  item_code     text,
  category      text,
  quantity      integer NOT NULL DEFAULT 0,
  unit          text,
  unit_price    numeric,
  reorder_level integer,
  location      text,
  supplier      text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='inventory_items_tenant_iso' AND polrelid='public.inventory_items'::regclass) THEN
    CREATE POLICY inventory_items_tenant_iso ON public.inventory_items
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_inventory_items_tenant     ON public.inventory_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_inventory_items_created_at ON public.inventory_items(created_at DESC);
