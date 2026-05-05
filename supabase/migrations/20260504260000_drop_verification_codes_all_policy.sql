-- Migration: drop the dangerously broad `verification_codes_all` policy.
--
-- Security finding (2026-05-04, advisor cleanup pass):
--   pg_policy row for `verification_codes_all` is:
--     polcmd       = '*'  (ALL commands)
--     polroles     = '{-}' (PUBLIC — every role, incl. anon)
--     polqual      = 'true'
--     polwithcheck = NULL
--
-- That means any anonymous, authenticated, or service caller could
-- SELECT/INSERT/UPDATE/DELETE every verification code in the system.
-- A direct `supabase.from('verification_codes').select('*')` call from
-- the portal or Flutter would have returned every signup/password-reset
-- code for every email in the project — the email is the identifier,
-- and `auth.jwt() ->> 'email'` is therefore not a meaningful guard.
--
-- The proper policies are already in place:
--   - `verification_codes_select_own` / `_insert_own` / `_delete_own`
--     restrict authenticated callers to rows where
--     `identifier = auth.jwt() ->> 'email'`.
--   - `verification_codes_service_role` lets the backend (Prisma over
--     BYPASSRLS, or service_role JWT) do everything.
--
-- The unauthenticated email-verification flow does NOT need
-- `_all` either: signup happens through SECURITY DEFINER functions
-- (`create_profile_for_signup`, `initialize_tenant_for_signup`) and
-- through the NestJS API which uses the service_role connection. No
-- direct PostgREST access is needed by an unauthenticated user.
--
-- Per CLAUDE.md rule #3, clients never call Supabase directly for
-- business data, so dropping `_all` does not break any documented
-- code path.
--
-- This migration also drops the parallel auditor warnings
-- (`rls_policy_always_true` on `verification_codes_all`) and reduces
-- four `multiple_permissive_policies` warnings on this table.

BEGIN;

DROP POLICY IF EXISTS verification_codes_all ON public.verification_codes;

-- Sanity-check: keep at least one SELECT, INSERT, DELETE policy in place
-- so legitimate authenticated-user flows still work.
DO $$
DECLARE
  cmds char[];
BEGIN
  SELECT array_agg(DISTINCT polcmd) INTO cmds
    FROM pg_policy
   WHERE polrelid = 'public.verification_codes'::regclass;

  -- 'r' = SELECT, 'a' = INSERT, 'd' = DELETE, '*' = ALL.
  IF NOT ('*' = ANY(cmds) OR 'r' = ANY(cmds)) THEN
    RAISE EXCEPTION 'verification_codes lost SELECT-permitting policy';
  END IF;
  IF NOT ('*' = ANY(cmds) OR 'a' = ANY(cmds)) THEN
    RAISE EXCEPTION 'verification_codes lost INSERT-permitting policy';
  END IF;
  IF NOT ('*' = ANY(cmds) OR 'd' = ANY(cmds)) THEN
    RAISE EXCEPTION 'verification_codes lost DELETE-permitting policy';
  END IF;
END
$$;

COMMIT;
