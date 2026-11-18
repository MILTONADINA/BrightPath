-- OWNER-GRANT-001 / BP-REVOCATION-001 (grant-rewire review F2): the grant store's
-- revocation facts and transition events are append-only, but their guards
-- (20261110124426, 20261117200000, 20261118120000) are ROW triggers, which never
-- fire on TRUNCATE, and service_role keeps Supabase's default ALL. Without this
-- migration service_role could TRUNCATE access_grant_revocations or
-- platform_grant_revocations and silently UN-REVOKE every revoked school or
-- platform-operator grant (the resolver reads "no revocation fact" as live), or
-- erase the access_grant_events history. TRUNCATE public.access_grants CASCADE
-- reaches all three, and the grant rows themselves are retained history
-- (a revocation is a new fact; the grant row is never deleted).
-- Immune to TRUNCATE means two layers, each failing closed on its own
-- (precedent 20261108120000_grade_revisions_truncate_guard.sql): no role that
-- serves clients or the backend holds TRUNCATE, and a statement-level BEFORE
-- TRUNCATE trigger refuses every other role, the table owner included; the
-- trigger also fires for the cascade of TRUNCATE public.access_grants CASCADE
-- or TRUNCATE public.tenants CASCADE.
-- Additive only: no earlier migration is edited.
BEGIN;

REVOKE TRUNCATE ON public.access_grants FROM service_role, authenticated, anon;
REVOKE TRUNCATE ON public.access_grant_events FROM service_role, authenticated, anon;
REVOKE TRUNCATE ON public.access_grant_revocations FROM service_role, authenticated, anon;
REVOKE TRUNCATE ON public.platform_grant_revocations FROM service_role, authenticated, anon;

CREATE OR REPLACE FUNCTION public.bpa_grant_store_reject_truncate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION '% is a retained grant-store record (TRUNCATE)', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_grant_store_reject_truncate() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS access_grants_no_truncate ON public.access_grants;
CREATE TRIGGER access_grants_no_truncate
  BEFORE TRUNCATE ON public.access_grants
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_grant_store_reject_truncate();

DROP TRIGGER IF EXISTS access_grant_events_no_truncate ON public.access_grant_events;
CREATE TRIGGER access_grant_events_no_truncate
  BEFORE TRUNCATE ON public.access_grant_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_grant_store_reject_truncate();

DROP TRIGGER IF EXISTS access_grant_revocations_no_truncate ON public.access_grant_revocations;
CREATE TRIGGER access_grant_revocations_no_truncate
  BEFORE TRUNCATE ON public.access_grant_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_grant_store_reject_truncate();

DROP TRIGGER IF EXISTS platform_grant_revocations_no_truncate ON public.platform_grant_revocations;
CREATE TRIGGER platform_grant_revocations_no_truncate
  BEFORE TRUNCATE ON public.platform_grant_revocations
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_grant_store_reject_truncate();

COMMIT;
