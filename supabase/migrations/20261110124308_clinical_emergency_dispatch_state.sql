-- FR-011 (INV-CONC-002, INV-CONC-008): an emergency action records the outcome
-- of its dispatch. A row is written as 'pending' before any dispatch, then moved
-- to 'sent', 'refused' or 'indeterminate'. A pending or indeterminate outcome is
-- never dispatched again automatically. The table is unreleased and holds no
-- production rows.
BEGIN;

ALTER TABLE public.clinical_emergency_actions
  ADD COLUMN IF NOT EXISTS dispatch_state varchar(32) NOT NULL DEFAULT 'pending'
    CHECK (dispatch_state IN ('pending', 'sent', 'refused', 'indeterminate'));

COMMIT;
