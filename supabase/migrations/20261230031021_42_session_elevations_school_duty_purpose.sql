-- INV-AUTHZ-610 (feature 42 FR-009): a school capability that needs a second
-- factor is confirmed under its own step-up purpose, SCHOOL_DUTY, so that
-- confirming a school duty never also elevates an act of another purpose.
-- SCHOOL_DUTY is tenant-bound: the scope constraint, which lists only the
-- platform purposes, already requires a tenant for it. RLS is unchanged.
BEGIN;

ALTER TABLE public.session_elevations
  DROP CONSTRAINT IF EXISTS session_elevations_purpose_check;
ALTER TABLE public.session_elevations
  ADD CONSTRAINT session_elevations_purpose_check
  CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'SCHOOL_DUTY', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE', 'PLATFORM_RELEASE_CONTROL'));

COMMIT;

-- ROLLBACK (manual, forward-only otherwise; run in one transaction):
--   BEGIN;
--   DELETE FROM public.session_elevations WHERE purpose = 'SCHOOL_DUTY';
--   ALTER TABLE public.session_elevations DROP CONSTRAINT session_elevations_purpose_check;
--   ALTER TABLE public.session_elevations
--     ADD CONSTRAINT session_elevations_purpose_check
--     CHECK (purpose IN ('ROLE_GRANT', 'FACTOR_CHANGE', 'TENANT_LIFECYCLE', 'PLATFORM_ROLE_GRANT', 'PLATFORM_TENANT_LIFECYCLE', 'PLATFORM_RELEASE_CONTROL'));
--   COMMIT;
