-- Forward remediation for the 2026-02-07 test-account incident.
--
-- Historical migration 20260207000007 granted this exact retired test identity
-- an unscoped platform_admin role. The identity and grant are derivable from
-- that source, so this deletion does not guess at legitimate user authority.
-- Replaying it is idempotent; every other identity, role, tenant, and
-- organization remains untouched.

BEGIN;

DELETE FROM public.user_roles
WHERE user_id = '498f71d5-4b67-4791-84f3-8b353eb882ac'::uuid
  AND role = 'platform_admin'
  AND tenant_id IS NULL
  AND organization_id IS NULL;

COMMIT;
