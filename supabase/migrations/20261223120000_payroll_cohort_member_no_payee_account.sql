-- Feature 29 D29-NOPAYEE-001 (J167, decided 2026-12-23): payroll payee accounts
-- are not stored, so a frozen cohort member names none.
--
-- public.payroll_cohort_members.payee_account_id was declared NOT NULL by
-- 20261110124529_29_payroll_core. This migration only relaxes that constraint.
-- It rewrites no row, backfills no value, drops nothing and adds no policy or
-- grant: row security and the append-only triggers of the table stay as they are,
-- and the foreign key still binds any value that is present.
--
-- ROLLBACK (manual, only if no NULL rows were written):
--   ALTER TABLE public.payroll_cohort_members ALTER COLUMN payee_account_id SET NOT NULL;
BEGIN;

ALTER TABLE public.payroll_cohort_members ALTER COLUMN payee_account_id DROP NOT NULL;

COMMIT;
