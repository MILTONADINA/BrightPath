-- BPA-LIBRARY (feature 23): integrity hardening below the application.
--
--  1. library_fine_obligations.assessed_by joins the frozen financial facts.
--     The separation-of-duties trigger (reject_library_assessor_as_appeal_decider,
--     20261027000100_bpa_library.sql) compares an appeal's decider with
--     assessed_by; a direct UPDATE of assessed_by before a decision would have
--     bypassed it. reject_library_fine_fact_update (20261027000300) now also
--     refuses a change to assessed_by.
--  2. library_fine_obligations.loan_id references the loan it was assessed on,
--     inside the same tenant and school: (tenant_id, organization_id, loan_id)
--     -> library_loans(tenant_id, organization_id, id). A NULL loan_id (a LOSS
--     source) is not checked (MATCH SIMPLE).
--  3. library_backfill_quarantine (tenant_id, organization_id) references the
--     school it names. organization_id stays NULL only to say "unresolved".
--
-- Additive and re-runnable. Both foreign keys are added NOT VALID, so they bind
-- every new row at once without failing on data already stored, and are then
-- validated only when no stored row violates them; otherwise a NOTICE names the
-- constraint and it stays NOT VALID until the offending rows are reviewed.
--
-- Rollback: ALTER TABLE public.library_fine_obligations
--             DROP CONSTRAINT IF EXISTS library_fine_obligations_loan_scope_fkey;
--           ALTER TABLE public.library_backfill_quarantine
--             DROP CONSTRAINT IF EXISTS library_backfill_quarantine_organization_fkey;
--           and re-run reject_library_fine_fact_update from
--           20261027000300_library_fine_decided_freeze.sql (the four-column form).
--
-- ===========================================================================
-- COMPLETE ROLLBACK of 20261027000100_bpa_library.sql.  Its own ROLLBACK block
-- (end of that file, which is immutable once reviewed) drops the tables and
-- columns it added but does not restore what it removed.  Run, in one
-- transaction, AFTER the rollback above:
--
-- BEGIN;
-- -- (a) that file's own ROLLBACK block, then the follow-up triggers/functions:
-- DROP TRIGGER IF EXISTS library_fine_appeals_decided_frozen ON public.library_fine_appeals;
-- DROP TRIGGER IF EXISTS library_fine_obligations_facts_frozen ON public.library_fine_obligations;
-- DROP FUNCTION IF EXISTS public.reject_library_decided_appeal_update();
-- DROP FUNCTION IF EXISTS public.reject_library_fine_fact_update();
-- -- (b) restore the tenant-only write policies it dropped
-- --     (definitions from 20260404000002_close_rls_gaps.sql):
-- CREATE POLICY "library_books_insert_tenant" ON public.library_books
--   FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_books_update_tenant" ON public.library_books
--   FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_books_delete_tenant" ON public.library_books
--   FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_borrowings_insert_tenant" ON public.library_borrowings
--   FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_borrowings_update_tenant" ON public.library_borrowings
--   FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_borrowings_delete_tenant" ON public.library_borrowings
--   FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_fines_insert_tenant" ON public.library_fines
--   FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_fines_update_tenant" ON public.library_fines
--   FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_fines_delete_tenant" ON public.library_fines
--   FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_reservations_insert_tenant" ON public.library_reservations
--   FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_reservations_update_tenant" ON public.library_reservations
--   FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- CREATE POLICY "library_reservations_delete_tenant" ON public.library_reservations
--   FOR DELETE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
-- -- (c) the school-identity index it created.  Drop it ONLY when no other
-- --     foreign key references organizations(tenant_id, id); it was created
-- --     IF NOT EXISTS, so an earlier migration may own it.
-- DROP INDEX IF EXISTS public.idx_organizations_tenant_org_identity;
-- COMMIT;
-- ===========================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.reject_library_fine_fact_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.amount_minor IS DISTINCT FROM OLD.amount_minor
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.policy_version IS DISTINCT FROM OLD.policy_version
     OR NEW.ledger_ref IS DISTINCT FROM OLD.ledger_ref
     OR NEW.assessed_by IS DISTINCT FROM OLD.assessed_by THEN
    RAISE EXCEPTION 'library fine amount, currency, policy version, ledger reference and assessor are immutable'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE public.library_fine_obligations
  DROP CONSTRAINT IF EXISTS library_fine_obligations_loan_scope_fkey;
ALTER TABLE public.library_fine_obligations
  ADD CONSTRAINT library_fine_obligations_loan_scope_fkey
  FOREIGN KEY (tenant_id, organization_id, loan_id)
  REFERENCES public.library_loans (tenant_id, organization_id, id)
  NOT VALID;

ALTER TABLE public.library_backfill_quarantine
  DROP CONSTRAINT IF EXISTS library_backfill_quarantine_organization_fkey;
ALTER TABLE public.library_backfill_quarantine
  ADD CONSTRAINT library_backfill_quarantine_organization_fkey
  FOREIGN KEY (tenant_id, organization_id)
  REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE
  NOT VALID;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.library_fine_obligations o
    WHERE o.loan_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.library_loans l
        WHERE l.tenant_id = o.tenant_id
          AND l.organization_id = o.organization_id
          AND l.id = o.loan_id)
  ) THEN
    RAISE NOTICE 'library_fine_obligations_loan_scope_fkey left NOT VALID: stored obligations name a loan outside their tenant and school';
  ELSE
    ALTER TABLE public.library_fine_obligations
      VALIDATE CONSTRAINT library_fine_obligations_loan_scope_fkey;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.library_backfill_quarantine q
    WHERE q.organization_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.organizations g
        WHERE g.tenant_id = q.tenant_id AND g.id = q.organization_id)
  ) THEN
    RAISE NOTICE 'library_backfill_quarantine_organization_fkey left NOT VALID: stored quarantine rows name a school outside their tenant';
  ELSE
    ALTER TABLE public.library_backfill_quarantine
      VALIDATE CONSTRAINT library_backfill_quarantine_organization_fkey;
  END IF;
END
$$;

COMMIT;
