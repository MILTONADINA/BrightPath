-- BP-FEE-POLICY-PUBLISH-001 / BP-INVOICE-ISSUE-001 (features/feature-19 FR-015.a and
-- FR-019.a; CTO money ruling 2026-12-23, ledger BM-083): a fee-policy version may be made of
-- fee items. Additive: five new columns, two CHECK constraints widened, and the
-- fee lineage key. No stored row is
-- rewritten; every existing published version still holds at least one fee structure.
--
-- Restore path: revert the code first. While no published version has zero fee structures,
-- no invoice line names a fee item and no batch item was refused for no_applicable_fee,
-- re-create fee_policy_published_complete and
-- finance_obligation_batch_items_refusal_reason_check in their former shape (no
-- unrecorded_fee_replacement refusal either) and drop the columns, with lineage_id's
-- constraints and index; a recorded lineage is lost, so export it first. Once an item-only version is published or issued, do not drop: published versions
-- and invoice lines are immutable records.
BEGIN;

ALTER TABLE public.fee_policy_versions
  ADD COLUMN IF NOT EXISTS fee_item_ids uuid[] NOT NULL DEFAULT '{}'
  CONSTRAINT fee_policy_versions_fee_item_ids_bound CHECK (cardinality(fee_item_ids) <= 100);

ALTER TABLE public.fee_policy_versions
  DROP CONSTRAINT IF EXISTS fee_policy_published_complete;
ALTER TABLE public.fee_policy_versions
  ADD CONSTRAINT fee_policy_published_complete CHECK (
    status = 'draft'
    OR (
      version_no IS NOT NULL
      AND published_by IS NOT NULL
      AND published_at IS NOT NULL
      AND (cohort_grade_level_id IS NOT NULL OR cohort_all_grades)
      AND currency IS NOT NULL
      AND due_rule IS NOT NULL
      AND cardinality(discount_precedence) >= 1
      AND (cardinality(fee_structure_ids) >= 1 OR cardinality(fee_item_ids) >= 1)
      AND jsonb_array_length(lines) >= 1
    )
  );

ALTER TABLE public.invoice_items
  ADD COLUMN IF NOT EXISTS source_fee_item_id uuid;

-- FR-019.a (ledger BM-142): the year-wide fees a learner's item did not bill again.
ALTER TABLE public.finance_obligation_batch_items
  ADD COLUMN IF NOT EXISTS already_billed_lines text[] NOT NULL DEFAULT '{}';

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
      'no_applicable_fee',
      'unrecorded_fee_replacement',
      'withdrawn_membership_old_row_enrolled'
    )
  );

-- FR-019.a: a replacement fee carries the lineage of the one it replaces, so a price
-- correction is not billed twice. The value is the id of the first fee structure, or the
-- item_key of the first fee item, of the chain, so it can cross the two kinds and has no
-- foreign key; the server takes it from a row of the same tenant, school and year. NULL:
-- no replacement recorded. Recorded once, by a person; never derived.
ALTER TABLE public.fee_structures
  ADD COLUMN IF NOT EXISTS lineage_id uuid;
ALTER TABLE public.fee_structures
  ADD CONSTRAINT fee_structures_lineage_not_self CHECK (lineage_id <> id);
CREATE INDEX IF NOT EXISTS idx_fee_structures_lineage
  ON public.fee_structures (tenant_id, lineage_id);
ALTER TABLE public.finance_fee_items
  ADD COLUMN IF NOT EXISTS lineage_id uuid
  CONSTRAINT finance_fee_items_lineage_not_self CHECK (lineage_id <> item_key);

COMMIT;
