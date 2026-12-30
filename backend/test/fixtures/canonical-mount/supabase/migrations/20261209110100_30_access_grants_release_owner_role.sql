-- ADR-007 Amendment 4, OD-RUNTIME-2 (INV-AUTHZ-090, INV-AUTHZ-110): the
-- dedicated release-owner grant. Role platform_release_owner is PLATFORM-only
-- (tenant and organization NULL) and never delegable. It is a separate row
-- from the platform_operator grant: one never stands in for the other.
-- Additive: each CHECK is re-added in the same transaction as the union of
-- its previous definition (20261117200000_30_first_school_role_grants.sql)
-- and the new role, and one new CHECK makes the release owner non-delegable.
-- RLS is unchanged.
BEGIN;

ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_scope_shape;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_scope_shape CHECK (
    (scope_kind = 'SCHOOL' AND tenant_id IS NOT NULL AND organization_id IS NOT NULL)
    OR (scope_kind = 'TENANT' AND tenant_id IS NOT NULL AND organization_id IS NULL)
    OR (scope_kind = 'PLATFORM' AND tenant_id IS NULL AND organization_id IS NULL
        AND role IN ('platform_operator', 'platform_release_owner'))
  );

ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_role_closed;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_role_closed CHECK (
    role IS NULL OR role IN (
      'platform_operator',
      'platform_release_owner',
      'school_administrator',
      'teacher',
      'finance_preparer',
      'finance_approver'
    )
  );

-- platform_operator and platform_release_owner are PLATFORM-only; every other
-- role is SCHOOL-only.
ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_role_scope;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_role_scope CHECK (
    role IS NULL
    OR (role IN ('platform_operator', 'platform_release_owner') AND scope_kind = 'PLATFORM')
    OR (role NOT IN ('platform_operator', 'platform_release_owner') AND scope_kind = 'SCHOOL')
  );

ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_release_owner_not_delegable;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_release_owner_not_delegable CHECK (
    role IS DISTINCT FROM 'platform_release_owner'
    OR (delegable = false AND mfa_condition = 'REQUIRED' AND parent_grant_id IS NULL)
  );

COMMIT;

-- ROLLBACK (manual, forward-only otherwise; run in one transaction):
--   BEGIN;
--   DELETE FROM public.access_grants WHERE role = 'platform_release_owner';
--   ALTER TABLE public.access_grants DROP CONSTRAINT access_grants_release_owner_not_delegable;
--   then re-add access_grants_scope_shape, access_grants_role_closed and
--   access_grants_role_scope exactly as in
--   20261117200000_30_first_school_role_grants.sql;
--   COMMIT;
