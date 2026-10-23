-- BPA-LIBRARY (feature 23): a REVERSED fine appeal must name its correction.
--
-- library_fine_appeals.correction_ledger_ref is the finance-ledger reference of
-- the appended correction that a reversal produced. library_fine_appeals_decided_shape_check
-- (20261018030000_bpa_library.sql) did not require it, so a REVERSED decision
-- could be stored without pointing at the financial fact it caused. The
-- backend now writes the DECIDED state and the reference in one statement; this
-- constraint makes the database refuse any other writer.
--
-- Additive and re-runnable. It validates existing rows: an environment that
-- holds a REVERSED appeal without a reference fails here, loudly, and must be
-- repaired from the ledger first rather than being waved through.
--
-- Rollback: ALTER TABLE public.library_fine_appeals
--           DROP CONSTRAINT IF EXISTS library_fine_appeals_reversal_ref_check;

BEGIN;

ALTER TABLE public.library_fine_appeals
  DROP CONSTRAINT IF EXISTS library_fine_appeals_reversal_ref_check;
ALTER TABLE public.library_fine_appeals
  ADD CONSTRAINT library_fine_appeals_reversal_ref_check CHECK (
    decision IS DISTINCT FROM 'REVERSED'
    OR (correction_ledger_ref IS NOT NULL
        AND length(btrim(correction_ledger_ref)) > 0)
  );

COMMIT;
