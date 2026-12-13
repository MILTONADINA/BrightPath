-- ADR-007 Amendment 4, OD-RUNTIME-1 (INV-AUTHZ-044, INV-AUTHZ-110): one
-- dedicated platform step-up purpose for the release-control plane,
-- PLATFORM_RELEASE_CONTROL. Like the two existing platform purposes it is
-- stored with tenant_id NULL; every tenant purpose still needs a tenant.
-- Additive: both CHECKs are re-added in the same transaction as the strict
-- union of the previous lists and the new purpose. RLS is unchanged.
BEGIN;

ALTER TABLE public.session_elevations
  DROP CONSTRAINT IF EXISTS session_elevations_purpose_check;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_purpose_check
  CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE', 'PLATFORM_RELEASE_CONTROL'));

ALTER TABLE public.session_elevations
  DROP CONSTRAINT IF EXISTS session_elevations_scope_matches_purpose;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_scope_matches_purpose
  CHECK ((purpose IN ('PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE', 'PLATFORM_RELEASE_CONTROL')) = (tenant_id IS NULL));

COMMIT;

-- ROLLBACK (manual, forward-only otherwise; run in one transaction):
--   BEGIN;
--   DELETE FROM public.session_elevations WHERE purpose = 'PLATFORM_RELEASE_CONTROL';
--   ALTER TABLE public.session_elevations DROP CONSTRAINT session_elevations_scope_matches_purpose;
--   ALTER TABLE public.session_elevations DROP CONSTRAINT session_elevations_purpose_check;
--   ALTER TABLE public.session_elevations
--     ADD CONSTRAINT session_elevations_purpose_check
--     CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE'));
--   ALTER TABLE public.session_elevations
--     ADD CONSTRAINT session_elevations_scope_matches_purpose
--     CHECK ((purpose IN ('PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE')) = (tenant_id IS NULL));
--   COMMIT;
