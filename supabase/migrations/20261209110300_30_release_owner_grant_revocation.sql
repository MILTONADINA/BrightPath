-- ADR-007 Amendment 4, OD-RUNTIME-2 as completed by ruling R2
-- (CTO-RELEASE-CONTROL-RUNTIME-002; INV-AUTHZ-090, INV-AUTHZ-110): a
-- release-owner grant is revocable, and the revocation is permanent.
--   * platform_grant_revocations may now also name a PLATFORM
--     platform_release_owner grant (it already names platform_operator
--     grants). The fact stays append-only: no revocation is ever undone, and
--     reissuing a person's operator grant never revives a revoked ownership.
--   * For a release-owner grant the guard, under the same advisory lock the
--     backend takes for every PLATFORM grant write
--     ('access-role-grants:platform'), refuses: a self-revocation; a revoker
--     who holds no other unrevoked, current release-owner grant; and so the
--     revocation of the last release owner. Two concurrent revocations of the
--     last two owners are serialized by that lock: the second finds its
--     revoker already revoked and is refused.
-- Additive: CREATE OR REPLACE of the existing guard function with the same
-- behaviour for platform_operator grants; the trigger is unchanged.
-- RLS is unchanged.
BEGIN;

CREATE OR REPLACE FUNCTION public.platform_grant_revocations_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  target public.access_grants%ROWTYPE;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'platform_grant_revocations rows are append-only'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO target FROM public.access_grants g
   WHERE g.id = NEW.grant_id
     AND g.scope_kind = 'PLATFORM'
     AND g.tenant_id IS NULL
     AND g.role IN ('platform_operator', 'platform_release_owner');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'platform_grant_revocations may only name a PLATFORM grant'
      USING ERRCODE = 'check_violation';
  END IF;
  IF target.role = 'platform_release_owner' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('access-role-grants:platform', 0));
    IF NEW.revoked_by = target.principal_id THEN
      RAISE EXCEPTION 'a release owner cannot revoke their own release-owner grant'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.access_grants o
       WHERE o.scope_kind = 'PLATFORM'
         AND o.tenant_id IS NULL
         AND o.role = 'platform_release_owner'
         AND o.principal_id = NEW.revoked_by
         AND o.status = 'ACTIVE'
         AND o.effective_from <= NEW.revoked_at
         AND (o.effective_to IS NULL OR o.effective_to > NEW.revoked_at)
         AND NOT EXISTS (
           SELECT 1 FROM public.platform_grant_revocations r
            WHERE r.grant_id = o.id
         )
    ) THEN
      RAISE EXCEPTION 'only another current release owner may revoke a release-owner grant; the last release owner is never revoked'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.platform_grant_revocations_guard()
  FROM PUBLIC, anon, authenticated;

COMMIT;

-- ROLLBACK (manual, forward-only otherwise): restore the previous guard body
-- from 20261118120000_30_platform_grant_revocations.sql with CREATE OR REPLACE
-- FUNCTION public.platform_grant_revocations_guard() in one transaction.
-- Release-owner revocation facts written meanwhile stay (append-only).
