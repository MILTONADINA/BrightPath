-- BPA-LIBRARY (feature 23): legacy fine obligations name the loan they belong to.
--
-- 20261018030000_bpa_library.sql backfilled every legacy pending fine as
-- source_kind 'LOAN' with source_id = the legacy library_borrowings.id.  That id
-- is not a library_loans.id: only OPEN borrowings became loans (their own id is
-- kept in library_loans.legacy_borrowing_id).  The assess path treats source_id
-- of a 'LOAN' obligation as a library_loans.id, so a legacy obligation on an open
-- borrowing pointed at a row that does not exist under that id.
--
-- source_id has two meanings after this migration, and only these two:
--   * loan_id IS NOT NULL: source_id = loan_id = library_loans.id.  Every
--     obligation assessed by the application, and every legacy obligation whose
--     borrowing became a loan, is in this form.
--   * loan_id IS NULL AND legacy_fine_id IS NOT NULL AND source_kind = 'LOAN':
--     a legacy fine on a borrowing that was already returned.  No loan exists for
--     it; source_id stays the legacy library_borrowings.id (the explicit legacy
--     link) and is never a loan id.
--
-- Additive data repair, re-runnable.  Only rows still in the legacy form are
-- touched, and none of the frozen financial facts (amount, currency, policy
-- version, ledger reference, assessor) changes.
--
-- Rollback: UPDATE public.library_fine_obligations o
--             SET source_id = l.legacy_borrowing_id, loan_id = NULL
--             FROM public.library_loans l
--             WHERE o.legacy_fine_id IS NOT NULL AND o.loan_id = l.id
--               AND l.legacy_borrowing_id IS NOT NULL
--               AND o.tenant_id = l.tenant_id
--               AND o.organization_id = l.organization_id;

BEGIN;

UPDATE public.library_fine_obligations o
SET source_id = l.id,
    loan_id = l.id
FROM public.library_loans l
WHERE o.legacy_fine_id IS NOT NULL
  AND o.source_kind = 'LOAN'
  AND o.loan_id IS NULL
  AND l.tenant_id = o.tenant_id
  AND l.organization_id = o.organization_id
  AND l.legacy_borrowing_id = o.source_id;

COMMIT;
