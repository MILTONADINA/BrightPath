-- Migration: rewrite verification_codes _own policies to use the
-- canonical `(SELECT auth.email())` form.
--
-- The current predicate is:
--    identifier = (SELECT (auth.jwt() ->> 'email'::text))
--
-- That expression already evaluates auth.jwt() once per query (it sits
-- inside a scalar subquery), so the runtime characteristics are correct.
-- However the Supabase advisor's `auth_rls_initplan` heuristic still
-- flags it — it looks for the literal `auth.<function>` token outside
-- a `(SELECT auth.<function>())` shape and the cast / arrow operator
-- inside the SELECT confuses the regex.
--
-- Rewriting to `(SELECT auth.email())` produces an equivalent value
-- (auth.email() is Supabase's documented shorthand for
-- `auth.jwt() ->> 'email'`) AND matches the advisor's expected shape,
-- removing the three remaining `auth_rls_initplan` warnings on this
-- table.

BEGIN;

DROP POLICY IF EXISTS verification_codes_select_own ON public.verification_codes;
CREATE POLICY verification_codes_select_own
  ON public.verification_codes
  AS PERMISSIVE
  FOR SELECT
  USING (identifier = (SELECT auth.email()));

DROP POLICY IF EXISTS verification_codes_insert_own ON public.verification_codes;
CREATE POLICY verification_codes_insert_own
  ON public.verification_codes
  AS PERMISSIVE
  FOR INSERT
  WITH CHECK (identifier = (SELECT auth.email()));

DROP POLICY IF EXISTS verification_codes_delete_own ON public.verification_codes;
CREATE POLICY verification_codes_delete_own
  ON public.verification_codes
  AS PERMISSIVE
  FOR DELETE
  USING (identifier = (SELECT auth.email()));

COMMIT;
