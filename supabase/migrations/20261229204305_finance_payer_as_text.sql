-- PAYER-TEXT-1..3 (features/feature-19-finance-collection.md, ledger BM-084).
-- OWNER_DECISIONS_2026-10-07: the payer is text as written on the settlement
-- and BrightPath has no payer links in V1. Adds a nullable payer_text to the
-- settlement, correction and plan-agreement facts and lets payer_ref be NULL,
-- with exactly one of the two on every row. No stored row changes: the facts
-- stay append-only and existing rows keep their payer_ref. RLS, grants, triggers
-- and tenant/school columns of the three tables are unchanged. The learner index
-- serves the approval limit, which now sums corrections by learner.
-- Restore path: forward only once a row carries payer_text, because the facts are
--   append-only and payer_ref cannot be restored to NOT NULL over such a row.
--   Disable the new caller, keep the rows and repair through a later additive
--   migration. With no such row, a later migration may remove, per table, the two
--   _payer_ checks and payer_text, set payer_ref NOT NULL again, and drop the
--   index idx_ledger_corrections_learner.
BEGIN;

ALTER TABLE public.ledger_settlements
  ADD COLUMN payer_text varchar(120),
  ALTER COLUMN payer_ref DROP NOT NULL,
  ADD CONSTRAINT ledger_settlements_payer_one_check
    CHECK (num_nonnulls(payer_ref, payer_text) = 1),
  ADD CONSTRAINT ledger_settlements_payer_text_check
    CHECK (payer_text IS NULL OR (payer_text = btrim(payer_text) AND length(payer_text) > 0));

ALTER TABLE public.ledger_corrections
  ADD COLUMN payer_text varchar(120),
  ALTER COLUMN payer_ref DROP NOT NULL,
  ADD CONSTRAINT ledger_corrections_payer_one_check
    CHECK (num_nonnulls(payer_ref, payer_text) = 1),
  ADD CONSTRAINT ledger_corrections_payer_text_check
    CHECK (payer_text IS NULL OR (payer_text = btrim(payer_text) AND length(payer_text) > 0));

ALTER TABLE public.finance_plan_agreements
  ADD COLUMN payer_text varchar(120),
  ALTER COLUMN payer_ref DROP NOT NULL,
  ADD CONSTRAINT finance_plan_agreements_payer_one_check
    CHECK (num_nonnulls(payer_ref, payer_text) = 1),
  ADD CONSTRAINT finance_plan_agreements_payer_text_check
    CHECK (payer_text IS NULL OR (payer_text = btrim(payer_text) AND length(payer_text) > 0));

CREATE INDEX idx_ledger_corrections_learner
  ON public.ledger_corrections (tenant_id, organization_id, student_id, currency);

COMMIT;
