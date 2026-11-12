-- FR-011 (INV-CONC-002, INV-CONC-008): a clinical-service obligation records the
-- outcome of handing it to the finance projection. A row is written as 'pending'
-- before any dispatch, then moved to 'sent', 'refused' or 'indeterminate'. A
-- pending or indeterminate outcome is never dispatched again automatically and
-- blocks a second obligation for the same encounter, item and learner until it is
-- reconciled. The table is unreleased and holds no production rows.
BEGIN;

ALTER TABLE public.clinical_service_obligations
  ADD COLUMN IF NOT EXISTS dispatch_state varchar(32) NOT NULL DEFAULT 'pending'
    CHECK (dispatch_state IN ('pending', 'sent', 'refused', 'indeterminate'));

COMMIT;
