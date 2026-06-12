-- ============================================================================
-- Migration: Catering dashboard backing tables (meal_plans, kitchen_inventory,
--            food_orders)
-- Date: 2026-06-12
-- Finding: R5-03 — the Catering Dashboard (/catering/dashboard) called
--          /boarding/catering/{stats,meal-plans,inventory} but the boarding
--          module had NO backing table for menu planning or kitchen stock
--          (only dormitories/rooms/allocations/exeats/mess-bills exist). The
--          portal hooks now degrade gracefully when these endpoints 404, and
--          the backend exposes them once these tables exist.
-- Owner action: apply this migration (it is NOT auto-applied). Until then the
--          /boarding/catering/* endpoints return empty/zero and the dashboard
--          shows empty states (no crash).
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(), mirroring the rest of the schema. tenant_id is
--          resolved from the JWT by the backend, never trusted from the client.
-- ============================================================================

-- ---------- meal_plans ----------
CREATE TABLE IF NOT EXISTS public.meal_plans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  date         date NOT NULL,
  meal_type    text NOT NULL DEFAULT 'lunch',
  main_course  text NOT NULL,
  sides        text,
  dessert      text,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.meal_plans ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='meal_plans_tenant_iso' AND polrelid='public.meal_plans'::regclass) THEN
    CREATE POLICY meal_plans_tenant_iso ON public.meal_plans
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_meal_plans_tenant ON public.meal_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meal_plans_date   ON public.meal_plans(date DESC);

-- ---------- kitchen_inventory ----------
CREATE TABLE IF NOT EXISTS public.kitchen_inventory (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name            text NOT NULL,
  category        text,
  quantity        integer NOT NULL DEFAULT 0,
  unit            text,
  min_stock_level integer DEFAULT 0,
  expiry_date     date,
  last_restocked  date,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.kitchen_inventory ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='kitchen_inventory_tenant_iso' AND polrelid='public.kitchen_inventory'::regclass) THEN
    CREATE POLICY kitchen_inventory_tenant_iso ON public.kitchen_inventory
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kitchen_inventory_tenant ON public.kitchen_inventory(tenant_id);

-- ---------- food_orders ----------
CREATE TABLE IF NOT EXISTS public.food_orders (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vendor       text,
  items        text NOT NULL,
  total_amount numeric(15,2),
  status       text NOT NULL DEFAULT 'pending',
  ordered_by   uuid,
  created_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.food_orders ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='food_orders_tenant_iso' AND polrelid='public.food_orders'::regclass) THEN
    CREATE POLICY food_orders_tenant_iso ON public.food_orders
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_food_orders_tenant ON public.food_orders(tenant_id);
CREATE INDEX IF NOT EXISTS idx_food_orders_status ON public.food_orders(status);
