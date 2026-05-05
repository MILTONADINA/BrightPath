-- Migration: revoke PostgREST EXECUTE on RLS-helper SECURITY DEFINER functions
--
-- Supabase advisor flagged that `public.is_org_admin()`,
-- `public.is_platform_admin()`, and `public.get_user_tenant_id()` are
-- callable as SECURITY DEFINER functions via /rest/v1/rpc/<name> by
-- both the `anon` and `authenticated` roles.
--
-- These three are RLS *helpers* — they exist to be used INSIDE policy
-- predicates (e.g. `USING (tenant_id = public.get_user_tenant_id())`).
-- Exposing them as REST endpoints lets a user enumerate "am I a
-- platform admin? whose tenant am I in?" via cross-origin calls,
-- which is unnecessary surface area. The policies that USE them still
-- work after we revoke EXECUTE, because policy evaluation runs in the
-- session role with the function's SECURITY DEFINER privileges.
--
-- The signup helpers (`create_profile_for_signup`,
-- `create_tenant_for_signup`, `initialize_tenant_for_signup`,
-- `initialize_tenant_for_group_signup`) intentionally remain
-- callable by `anon` — that's their purpose: a brand-new user with
-- no JWT yet calls them via REST to bootstrap their tenant. The
-- advisor warning on those is a false positive and is left in place.

BEGIN;

REVOKE EXECUTE ON FUNCTION public.is_org_admin() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.is_platform_admin() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.get_user_tenant_id() FROM anon, authenticated, public;

-- These functions are still invoked from policy predicates running as
-- the session role; that path uses the SECURITY DEFINER privilege of
-- the function owner, not the caller's EXECUTE permission, so the
-- revoke does not break RLS evaluation.

COMMIT;
