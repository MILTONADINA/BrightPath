-- Add covering indexes for five foreign keys the Supabase performance advisor
-- flagged as unindexed.
--
-- Why this matters here specifically, beyond generic join performance:
--
--  * An unindexed FK makes every DELETE on the PARENT table scan the whole child
--    table to enforce the constraint. Two of these are student_id FKs, and this
--    product soft-deletes students with a cascade over active memberships
--    (student-soft-delete.helper.ts) — so a withdrawal did a sequential scan of
--    boarding_house_allocations and hostel_attendance each time.
--
--  * Two are tenant_id FKs. Backend Prisma connects as service_role and BYPASSES
--    RLS, so an explicit tenant_id predicate is the ONLY tenant isolation on that
--    path — meaning tenant_id appears in essentially every query against these
--    tables. Leaving it unindexed makes the most frequently filtered column the
--    slowest.
--
--  * transport_trips.driver_id is read per-driver by the transport officer views.
--
-- Names follow the existing convention in this repo (idx_<table>_<column>, as
-- established by 20260117000007_add_fk_indexes.sql and
-- 20260404000003_add_missing_tenant_id_indexes.sql).
--
-- Safe to re-run: IF NOT EXISTS. Non-blocking risk is nil at current data volume
-- (all five tables are small); CONCURRENTLY is deliberately NOT used because it
-- cannot run inside the migration transaction.

CREATE INDEX IF NOT EXISTS idx_boarding_house_allocations_student_id
  ON public.boarding_house_allocations (student_id);

CREATE INDEX IF NOT EXISTS idx_hostel_attendance_student_id
  ON public.hostel_attendance (student_id);

CREATE INDEX IF NOT EXISTS idx_gdpr_requests_tenant_id
  ON public.gdpr_requests (tenant_id);

CREATE INDEX IF NOT EXISTS idx_webauthn_credentials_tenant_id
  ON public.webauthn_credentials (tenant_id);

CREATE INDEX IF NOT EXISTS idx_transport_trips_driver_id
  ON public.transport_trips (driver_id);
