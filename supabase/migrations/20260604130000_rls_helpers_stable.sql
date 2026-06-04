-- =============================================================================
-- Mark RLS helper functions STABLE (planner perf at scale)
-- =============================================================================
-- get_user_tenant_id(), is_platform_admin(), is_org_admin() are SECURITY DEFINER
-- helpers used INSIDE RLS policy predicates across ~178 tenant tables, e.g.
--   USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
--
-- They were created without a volatility marker, so PostgreSQL treats them as
-- VOLATILE. A VOLATILE function in a row predicate cannot be hoisted, so the
-- planner re-evaluates the profiles / user_roles lookup FOR EVERY ROW scanned.
-- On a realtime/direct-Supabase-client query over a large table that turns a
-- single index lookup into O(rows) extra lookups against profiles/user_roles.
--
-- These helpers only READ within a single statement (and their result is
-- constant for the duration of a statement for a given auth.uid()), so STABLE
-- is correct: the planner evaluates them once (InitPlan) and reuses the result.
-- ALTER FUNCTION ... STABLE changes ONLY the volatility marker — the function
-- bodies, SECURITY DEFINER privilege, and search_path are untouched. Fully
-- reversible with ALTER FUNCTION ... VOLATILE.
--
-- Verify after apply: EXPLAIN a SELECT on an RLS-protected table and confirm
-- the helper appears in an InitPlan (once), not the per-row Filter; re-run the
-- Supabase advisor (auth_rls_initplan) — it should report 0 warnings for these.
-- =============================================================================

BEGIN;

ALTER FUNCTION public.get_user_tenant_id() STABLE;
ALTER FUNCTION public.is_platform_admin() STABLE;
ALTER FUNCTION public.is_org_admin() STABLE;

COMMIT;
