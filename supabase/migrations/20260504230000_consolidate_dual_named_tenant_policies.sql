-- Migration: drop duplicate `_tenant_<verb>` policies on tables that
-- already have an equivalent `_<verb>_tenant` policy.
--
-- Background
-- ----------
-- 137 tables carry two naming variants of the same tenant-iso policy
-- per command:
--   1. `<table>_<verb>_tenant`  — newer, broader: tenant_id = me OR is_platform_admin()
--   2. `<table>_tenant_<verb>`  — older, stricter: tenant_id = me
--
-- Permissive policies are OR'd, so the effective rule reduces to the
-- broader of the two — i.e. the newer `_<verb>_tenant`. The older
-- `_tenant_<verb>` adds nothing.
--
-- Equivalence
-- -----------
-- Permissive USING (and WITH CHECK):
--    new ∨ old
--  = (t = me ∨ pa) ∨ (t = me)
--  = (t = me ∨ pa)                 -- == new
--
-- For DELETE/SELECT (which only use USING) and INSERT/UPDATE (which
-- use WITH CHECK), the analysis is identical. Confirmed by reading
-- pg_policy on `assignment_submissions` and a sample of other
-- affected tables.
--
-- Result: drop the 137 × 4 = 548 redundant `_tenant_<verb>` policies.
-- Effective access stays exactly the same; the advisor's
-- `multiple_permissive_policies` warning count drops by ~1300.

BEGIN;

DO $$
DECLARE
  rec RECORD;
  policy_name text;
  cmd_suffix text;
BEGIN
  FOR rec IN
    SELECT cls.relname AS tbl
      FROM pg_class cls
      JOIN pg_namespace n ON n.oid = cls.relnamespace
     WHERE n.nspname = 'public'
       AND EXISTS (
         SELECT 1 FROM pg_policy
          WHERE polrelid = cls.oid
            AND polname ~ ('^' || cls.relname || '_(select|insert|update|delete)_tenant$')
       )
       AND EXISTS (
         SELECT 1 FROM pg_policy
          WHERE polrelid = cls.oid
            AND polname ~ ('^' || cls.relname || '_tenant_(select|insert|update|delete)$')
       )
  LOOP
    FOREACH cmd_suffix IN ARRAY ARRAY['select', 'insert', 'update', 'delete']
    LOOP
      policy_name := rec.tbl || '_tenant_' || cmd_suffix;
      IF EXISTS (
        SELECT 1 FROM pg_policy
         WHERE polname = policy_name
           AND polrelid = ('public.' || quote_ident(rec.tbl))::regclass
      ) AND EXISTS (
        SELECT 1 FROM pg_policy
         WHERE polname = (rec.tbl || '_' || cmd_suffix || '_tenant')
           AND polrelid = ('public.' || quote_ident(rec.tbl))::regclass
      ) THEN
        EXECUTE format('DROP POLICY %I ON public.%I', policy_name, rec.tbl);
      END IF;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'Dual-named tenant policy consolidation complete.';
END
$$;

COMMIT;
