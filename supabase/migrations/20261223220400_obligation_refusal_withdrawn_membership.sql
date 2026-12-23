-- BP-PROGRESSION-WITHDRAW-001 / feature 96 FR-016 (decision 2026-12-23): a fee
-- run records its own refusal reason for a learner whose withdrawn membership
-- wins over a legacy enrolment row that still says enrolled. This only widens the
-- allowed list of 20261110124523; no row is written and no column changes.
--
-- Forward recovery: the wider list is harmless to the previous application, which
-- never writes the new value. It is not narrowed again once a run has used it.
BEGIN;

ALTER TABLE public.finance_obligation_batch_items
  DROP CONSTRAINT IF EXISTS finance_obligation_batch_items_refusal_reason_check;

ALTER TABLE public.finance_obligation_batch_items
  ADD CONSTRAINT finance_obligation_batch_items_refusal_reason_check CHECK (
    refusal_reason IS NULL OR refusal_reason IN (
      'missing_currency',
      'duplicate_payer_linkage',
      'no_payer_linkage',
      'stale_enrollment',
      'student_out_of_scope',
      'existing_obligation',
      'withdrawn_membership_old_row_enrolled'
    )
  );

COMMIT;
