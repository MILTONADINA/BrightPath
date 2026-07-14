-- ============================================================================
-- Migration: Maintenance-management backing tables (maintenance_requests,
--            facilities)
-- Date: 2026-07-14
-- Finding: dead-route drain — the Maintenance Dashboard (/maintenance/dashboard)
--          calls /maintenance/{stats,requests,requests/:id,facilities,
--          facilities/:id} but there was NO @Controller('maintenance') and no
--          backing Prisma models anywhere in backend/src. The portal degraded
--          gracefully (safeGet → empty; MAINTENANCE_WRITE_AVAILABLE=false gated
--          the write controls). This creates the tables so the backend can serve
--          those endpoints and the write controls can be enabled honestly.
--
-- Column shapes mirror the portal contracts exactly (apps/portal/src/lib/api/
--          maintenance.ts): MaintenanceRequest + Facility.
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id is resolved from the JWT by the
--          backend (service-role writers bypass RLS), never trusted from the
--          client.
--
-- NOTE: 20260117000000_baseline.sql created EMPTY, UNUSED placeholder
--          `maintenance_requests` / `facilities` tables whose columns differ
--          from the portal contract this feature serves (e.g. facilities used
--          floor_area_sqm/location instead of building/floor/description). Those
--          placeholders were never wired to any backend/model and hold 0 rows
--          with no FK dependents (verified on prod), so we DROP + recreate them
--          to the real contract here. Safe: no data, nothing references them.
-- ============================================================================

-- ---------- maintenance_requests ----------
DROP TABLE IF EXISTS public.maintenance_requests CASCADE;
CREATE TABLE IF NOT EXISTS public.maintenance_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  title        text NOT NULL,
  description  text,
  category     text NOT NULL,
  priority     text NOT NULL DEFAULT 'normal',
  status       text NOT NULL DEFAULT 'pending',
  location     text,
  reported_by  uuid,
  assigned_to  uuid,
  started_at   timestamptz,
  completed_at timestamptz,
  notes        text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.maintenance_requests ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='maintenance_requests_tenant_iso' AND polrelid='public.maintenance_requests'::regclass) THEN
    CREATE POLICY maintenance_requests_tenant_iso ON public.maintenance_requests
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_maintenance_requests_tenant  ON public.maintenance_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_status  ON public.maintenance_requests(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_maintenance_requests_created ON public.maintenance_requests(tenant_id, created_at DESC);

-- ---------- facilities ----------
DROP TABLE IF EXISTS public.facilities CASCADE;
CREATE TABLE IF NOT EXISTS public.facilities (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name        text NOT NULL,
  type        text,
  building    text,
  floor       text,
  capacity    integer,
  status      text NOT NULL DEFAULT 'active',
  description text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.facilities ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='facilities_tenant_iso' AND polrelid='public.facilities'::regclass) THEN
    CREATE POLICY facilities_tenant_iso ON public.facilities
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_facilities_tenant ON public.facilities(tenant_id);
CREATE INDEX IF NOT EXISTS idx_facilities_status ON public.facilities(tenant_id, status);
