-- ============================================================================
-- Migration: Warden dashboard backing tables (boarding_houses,
--            boarding_house_allocations, hostel_attendance)
-- Date: 2026-06-12
-- Finding: R5-05 — the Warden Dashboard (/warden/dashboard) called
--          /boarding/warden/stats, /boarding/houses and /boarding/attendance.
--          The boarding module modeled dormitories/rooms/bed_allocations
--          (school-style) and university_hostels (tertiary), but not the
--          warden's "boarding house" view with per-house capacity/occupancy nor
--          a hostel roll-call ledger. The portal hooks now degrade gracefully on
--          404, and the backend serves these endpoints once these tables exist.
-- Owner action: apply this migration (it is NOT auto-applied). Until then the
--          /boarding/houses, /boarding/warden/stats and /boarding/attendance
--          endpoints return empty/zero and the dashboard shows empty states.
--
-- Tenant isolation: RLS enabled, tenant_id scoped via get_user_tenant_id() OR
--          is_platform_admin(). tenant_id is resolved from the JWT by the
--          backend, never trusted from the client.
-- ============================================================================

-- ---------- boarding_houses ----------
CREATE TABLE IF NOT EXISTS public.boarding_houses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name            text NOT NULL,
  capacity        integer NOT NULL DEFAULT 0,
  gender          text,
  floor_count     integer DEFAULT 1,
  house_parent_id uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.boarding_houses ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='boarding_houses_tenant_iso' AND polrelid='public.boarding_houses'::regclass) THEN
    CREATE POLICY boarding_houses_tenant_iso ON public.boarding_houses
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_boarding_houses_tenant ON public.boarding_houses(tenant_id);

-- ---------- boarding_house_allocations ----------
-- A boarder is allocated to a house. This is distinct from the existing
-- bed_allocations (dormitory-room/bed level); the warden view is house-level.
CREATE TABLE IF NOT EXISTS public.boarding_house_allocations (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id        uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  boarding_house_id uuid NOT NULL REFERENCES public.boarding_houses(id) ON DELETE CASCADE,
  room_number       text,
  bed_number        text,
  status            text NOT NULL DEFAULT 'pending',
  academic_year_id  uuid,
  approved_at       timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.boarding_house_allocations ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='boarding_house_allocations_tenant_iso' AND polrelid='public.boarding_house_allocations'::regclass) THEN
    CREATE POLICY boarding_house_allocations_tenant_iso ON public.boarding_house_allocations
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bha_tenant ON public.boarding_house_allocations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_bha_house  ON public.boarding_house_allocations(boarding_house_id);
CREATE INDEX IF NOT EXISTS idx_bha_status ON public.boarding_house_allocations(tenant_id, status);

-- ---------- hostel_attendance ----------
CREATE TABLE IF NOT EXISTS public.hostel_attendance (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id  uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  date       date NOT NULL DEFAULT CURRENT_DATE,
  status     text NOT NULL DEFAULT 'present',
  marked_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.hostel_attendance ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policy WHERE polname='hostel_attendance_tenant_iso' AND polrelid='public.hostel_attendance'::regclass) THEN
    CREATE POLICY hostel_attendance_tenant_iso ON public.hostel_attendance
      FOR ALL
      USING ((tenant_id = get_user_tenant_id()) OR is_platform_admin())
      WITH CHECK ((tenant_id = get_user_tenant_id()) OR is_platform_admin());
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_hostel_attendance_tenant ON public.hostel_attendance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_hostel_attendance_date   ON public.hostel_attendance(tenant_id, date DESC);
