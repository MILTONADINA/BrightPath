-- ============================================================================
-- Migration: Transport trips + fuel logs backing tables (transport_trips,
--            fuel_logs)
-- Date: 2026-07-14
-- Finding: dead-route drain — the Transport-officer Dashboard called
--          /transport/{trips,trips/today,fuel-logs} (+ POST/PATCH) but the
--          transport module implemented only vehicles/routes/route-stops/
--          drivers/assignments — no transport_trips / fuel_logs models existed.
--          The portal degraded gracefully (safeGet → []; TRANSPORT_TRIPS_AVAILABLE
--          / TRANSPORT_FUEL_AVAILABLE = false gated the write controls). This
--          creates the tables so the backend can serve trips + fuel-logs and the
--          officer-stats todayTrips counter can report real data.
--
-- Column shapes mirror the portal contracts exactly (apps/portal/src/lib/api/
--          transport/routes.ts): TransportTrip + FuelLog. departure_time /
--          arrival_time are stored as text because the portal sends them as free
--          strings (either time-of-day or ISO) — text is lossless for the contract.
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id + vehicle ownership are resolved from
--          the JWT tenant by the backend, never trusted from the client.
-- ============================================================================

-- NOTE: 20260117000000_baseline.sql created EMPTY, UNUSED placeholder
--       transport_trips / fuel_logs tables whose columns differ from the portal
--       contract (passenger_count vs passengers; fuel_station + no fuel_type vs
--       station + fuel_type). They hold 0 rows with no FK dependents (verified
--       on prod) and were never wired, so we DROP + recreate to the real
--       contract here. Safe: no data, nothing references them.

-- ---------- transport_trips ----------
DROP TABLE IF EXISTS public.transport_trips CASCADE;
CREATE TABLE IF NOT EXISTS public.transport_trips (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id      uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vehicle_id     uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
  route_id       uuid REFERENCES public.transport_routes(id) ON DELETE SET NULL,
  driver_id      uuid REFERENCES public.transport_drivers(id) ON DELETE SET NULL,
  trip_date      date NOT NULL,
  departure_time text,
  arrival_time   text,
  purpose        text,
  status         text NOT NULL DEFAULT 'scheduled',
  passengers     integer,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.transport_trips ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='transport_trips_tenant_iso' AND polrelid='public.transport_trips'::regclass) THEN
    CREATE POLICY transport_trips_tenant_iso ON public.transport_trips
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transport_trips_tenant  ON public.transport_trips(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_date    ON public.transport_trips(tenant_id, trip_date DESC);
CREATE INDEX IF NOT EXISTS idx_transport_trips_vehicle ON public.transport_trips(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_transport_trips_route   ON public.transport_trips(route_id);

-- ---------- fuel_logs ----------
DROP TABLE IF EXISTS public.fuel_logs CASCADE;
CREATE TABLE IF NOT EXISTS public.fuel_logs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  vehicle_id       uuid NOT NULL REFERENCES public.transport_vehicles(id) ON DELETE CASCADE,
  date             date NOT NULL,
  liters           numeric(10,2) NOT NULL,
  cost             numeric(12,2) NOT NULL,
  odometer_reading integer,
  fuel_type        text,
  station          text,
  receipt_number   text,
  recorded_by      uuid,
  notes            text,
  created_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fuel_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='fuel_logs_tenant_iso' AND polrelid='public.fuel_logs'::regclass) THEN
    CREATE POLICY fuel_logs_tenant_iso ON public.fuel_logs
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_fuel_logs_tenant  ON public.fuel_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_vehicle ON public.fuel_logs(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_fuel_logs_date    ON public.fuel_logs(tenant_id, date DESC);
