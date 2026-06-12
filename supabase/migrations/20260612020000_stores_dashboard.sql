-- ============================================================================
-- Migration: Storekeeper dashboard backing tables (store_items,
--            store_transactions, store_requisitions)
-- Date: 2026-06-12
-- Finding: R5-04 — the Storekeeper Dashboard (/stores/dashboard) called
--          /assets/stores/{stats,items,transactions,requisitions} but the
--          assets module had NO general-store inventory + stock-movement model
--          (asset/inventory_items track fixed assets and admin stock, not a
--          storekeeper's issue/receive ledger). The portal hooks now degrade
--          gracefully on 404, and the backend serves these endpoints once these
--          tables exist.
-- Owner action: apply this migration (it is NOT auto-applied). Until then the
--          /assets/stores/* endpoints return empty/zero and the dashboard shows
--          empty states (no crash).
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id is resolved from the JWT by the
--          backend, never trusted from the client.
-- ============================================================================

-- ---------- store_items ----------
CREATE TABLE IF NOT EXISTS public.store_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name             text NOT NULL,
  sku              text,
  category         text,
  description      text,
  unit             text,
  current_quantity integer NOT NULL DEFAULT 0,
  min_stock_level  integer DEFAULT 0,
  max_stock_level  integer,
  unit_cost        numeric(15,2),
  location         text,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='store_items_tenant_iso' AND polrelid='public.store_items'::regclass) THEN
    CREATE POLICY store_items_tenant_iso ON public.store_items
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_store_items_tenant ON public.store_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_items_active ON public.store_items(tenant_id, is_active);

-- ---------- store_transactions ----------
CREATE TABLE IF NOT EXISTS public.store_transactions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_id      uuid NOT NULL REFERENCES public.store_items(id) ON DELETE CASCADE,
  type         text NOT NULL DEFAULT 'adjustment',
  quantity     integer NOT NULL DEFAULT 0,
  reason       text,
  reference    text,
  performed_by uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_transactions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='store_transactions_tenant_iso' AND polrelid='public.store_transactions'::regclass) THEN
    CREATE POLICY store_transactions_tenant_iso ON public.store_transactions
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_store_transactions_tenant ON public.store_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_transactions_item   ON public.store_transactions(item_id);
CREATE INDEX IF NOT EXISTS idx_store_transactions_created ON public.store_transactions(created_at DESC);

-- ---------- store_requisitions ----------
CREATE TABLE IF NOT EXISTS public.store_requisitions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  item_name    text NOT NULL,
  quantity     integer NOT NULL DEFAULT 0,
  department   text,
  requested_by uuid,
  status       text NOT NULL DEFAULT 'pending',
  notes        text,
  processed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.store_requisitions ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='store_requisitions_tenant_iso' AND polrelid='public.store_requisitions'::regclass) THEN
    CREATE POLICY store_requisitions_tenant_iso ON public.store_requisitions
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_store_requisitions_tenant ON public.store_requisitions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_requisitions_status ON public.store_requisitions(tenant_id, status);
