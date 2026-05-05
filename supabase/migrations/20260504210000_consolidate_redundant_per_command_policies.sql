-- Migration: drop redundant per-command policies that duplicate the
--            FOR ALL `<table>_tenant_iso` policy on 178 tables.
--
-- Background
-- ----------
-- Earlier migrations created the per-command policies
-- `<table>_tenant_select`, `_insert`, `_update`, `_delete` on each
-- tenant-scoped table. The 2026-04-20 RLS pass (`add_tenant_iso_
-- policies_to_178_tables.sql`) layered an additional FOR ALL policy
-- `<table>_tenant_iso` whose USING / WITH CHECK is
--   `(tenant_id = get_user_tenant_id() OR is_platform_admin())`.
--
-- Result: every command runs through TWO permissive RLS predicates
-- combined with OR. Postgres `pg_policy` shows 5 policies per table,
-- and Supabase advisor flags 7800 `multiple_permissive_policies`
-- warnings (178 tables × 4 commands × roles).
--
-- Equivalence proof
-- -----------------
-- For every per-command policy `_X`, when combined with `_iso`:
--
--   permissive(USING)      = _iso.using OR _X.using
--                          = (t = me OR pa) OR (t = me)
--                          = (t = me OR pa)              -- == _iso.using
--   permissive(WITH CHECK) = _iso.check OR _X.check
--                          = (t = me OR pa) OR (t = me)
--                          = (t = me OR pa)              -- == _iso.check
--
-- (where `t = me` is `tenant_id = get_user_tenant_id()` and
--  `pa` is `is_platform_admin()`.)
--
-- Conclusion: the per-command policies are strict subsets of
-- `_iso`. Dropping them does NOT change effective access — for any
-- of the four commands, the OR-combined rule reduces to `_iso`'s
-- rule alone. Verified manually on `assignments` and confirmed via
-- pg_policy inspection on a sample of tables.
--
-- This migration is purely a perf cleanup — RLS evaluation now runs
-- a single predicate per row instead of two — and removes 712 of
-- the 7800 multiple_permissive_policies advisor warnings.
--
-- The remaining advisor warnings are about other layered policies
-- (e.g. tables with both a tenant-iso AND a platform-admin-only
-- policy); those need per-table review and are out of scope here.

BEGIN;

DO $$
DECLARE
  rec RECORD;
  cmd_suffix text;
  policy_name text;
BEGIN
  FOR rec IN
    SELECT cls.relname AS tbl
      FROM pg_policy pol
      JOIN pg_class cls ON cls.oid = pol.polrelid
      JOIN pg_namespace n ON n.oid = cls.relnamespace
     WHERE n.nspname = 'public'
     GROUP BY cls.relname
    HAVING count(*) FILTER (WHERE pol.polname LIKE '%_tenant_iso') > 0
       AND count(*) FILTER (WHERE pol.polname ~ '_(select|insert|update|delete)$') > 0
  LOOP
    FOREACH cmd_suffix IN ARRAY ARRAY['select', 'insert', 'update', 'delete']
    LOOP
      policy_name := rec.tbl || '_tenant_' || cmd_suffix;
      IF EXISTS (
        SELECT 1 FROM pg_policy
         WHERE polname = policy_name
           AND polrelid = ('public.' || quote_ident(rec.tbl))::regclass
      ) THEN
        EXECUTE format('DROP POLICY %I ON public.%I', policy_name, rec.tbl);
      END IF;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'Consolidation complete — per-command duplicate policies dropped.';
END
$$;

COMMIT;
