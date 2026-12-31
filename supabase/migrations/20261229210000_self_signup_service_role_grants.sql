-- BP-TENANT-SELF-SIGNUP-001. 20261229205100 declared narrower service_role
-- grants while the role still held the default ALL, so they changed nothing.
-- Revoke first, then grant exactly what that file declares. No row changes.
-- Forward recovery: a wider grant is a new, reviewed migration.
BEGIN;
REVOKE ALL ON public.self_signup_policies, public.self_signup_registrations, public.self_signup_budgets
  FROM service_role;
GRANT SELECT, INSERT ON public.self_signup_policies TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.self_signup_registrations, public.self_signup_budgets TO service_role;
ALTER FUNCTION public.school_trial_policy_immutable() SET search_path = '';
COMMIT;
