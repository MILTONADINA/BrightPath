-- INV-TENANCY-010: onboarding_state has RLS enabled but, since
-- 20260119000011_drop_duplicate_policies.sql dropped its three policies, no policy.
-- Access is already default-deny for roles that do not bypass RLS; the backend
-- reaches the table through service_role (organization-onboarding*.service.ts).
-- This makes the deny explicit and behaviour-neutral so the migration RLS lint
-- can see the intended posture. It grants nothing.
BEGIN;

ALTER TABLE public.onboarding_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS onboarding_state_deny_direct ON public.onboarding_state;
CREATE POLICY onboarding_state_deny_direct ON public.onboarding_state
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
