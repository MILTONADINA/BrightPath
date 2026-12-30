-- INV-AUTHZ-044 (BP-SESSION-ELEVATE-001, BP-GRANT-ISSUE-001): a tenant-less
-- platform operator must be able to step up for the platform control plane,
-- or no school can ever receive its first school administrator.
-- A platform elevation carries tenant_id NULL and one of the platform purposes
-- (PLATFORM_ROLE_GRANT, PLATFORM_TENANT_LIFECYCLE); a tenant elevation keeps a
-- tenant and never a platform purpose. The CHECK binds the two together so
-- neither scope can satisfy the other.
BEGIN;

ALTER TABLE public.session_elevations ALTER COLUMN tenant_id DROP NOT NULL;

ALTER TABLE public.session_elevations
  DROP CONSTRAINT IF EXISTS session_elevations_purpose_check;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_purpose_check
  CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE'));
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_scope_matches_purpose
  CHECK ((purpose IN ('PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE')) = (tenant_id IS NULL));

-- NULLs are distinct in a plain unique index: rebuild it so at most one active
-- platform elevation exists per (principal, session, purpose).
DROP INDEX IF EXISTS public.session_elevations_one_active;
CREATE UNIQUE INDEX session_elevations_one_active
  ON public.session_elevations (
    COALESCE(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid),
    user_id, session_id, purpose)
  WHERE revoked_at IS NULL;

COMMIT;

-- ROLLBACK (manual, forward-only otherwise; run in one transaction):
--   BEGIN;
--   DELETE FROM public.session_elevations
--     WHERE purpose IN ('PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE') OR tenant_id IS NULL;
--   ALTER TABLE public.session_elevations DROP CONSTRAINT session_elevations_scope_matches_purpose;
--   ALTER TABLE public.session_elevations DROP CONSTRAINT session_elevations_purpose_check;
--   ALTER TABLE public.session_elevations
--     ADD CONSTRAINT session_elevations_purpose_check
--     CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE'));
--   ALTER TABLE public.session_elevations ALTER COLUMN tenant_id SET NOT NULL;
--   DROP INDEX IF EXISTS public.session_elevations_one_active;
--   CREATE UNIQUE INDEX session_elevations_one_active
--     ON public.session_elevations (tenant_id, user_id, session_id, purpose)
--     WHERE revoked_at IS NULL;
--   COMMIT;
