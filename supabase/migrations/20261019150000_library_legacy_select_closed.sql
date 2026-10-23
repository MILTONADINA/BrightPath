-- BPA-LIBRARY (feature 23): browser roles may not read the legacy library tables.
--
-- 20260404000002_close_rls_gaps.sql left a tenant-only SELECT policy on each of
-- library_books, library_borrowings, library_fines and library_reservations:
--   FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
-- 20261018030000_bpa_library.sql dropped the INSERT / UPDATE / DELETE policies but kept
-- these. Fines, loans and custody claims are now school- and borrower-scoped data owned
-- by the backend (service_role bypasses RLS), so a tenant-wide read through PostgREST
-- would expose every school's loans and every borrower's fines. RLS stays enabled and
-- no policy is left, and the table privileges of anon / authenticated are revoked as
-- well so a platform default ACL cannot reopen the read.
--
-- Re-runnable. service_role keeps its grants.
--
-- Rollback (restores the tenant-wide read; do not run while the school-scoped
-- library is live):
--   GRANT SELECT ON public.library_books, public.library_borrowings,
--     public.library_fines, public.library_reservations TO authenticated;
--   CREATE POLICY "<table>_select_tenant" ON public.<table> FOR SELECT
--     USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

BEGIN;

DROP POLICY IF EXISTS "library_books_select_tenant" ON public.library_books;
DROP POLICY IF EXISTS "library_borrowings_select_tenant" ON public.library_borrowings;
DROP POLICY IF EXISTS "library_fines_select_tenant" ON public.library_fines;
DROP POLICY IF EXISTS "library_reservations_select_tenant" ON public.library_reservations;

REVOKE ALL ON TABLE
  public.library_books, public.library_borrowings,
  public.library_fines, public.library_reservations
FROM anon, authenticated;

COMMIT;
