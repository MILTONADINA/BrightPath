-- BP-LIBRARY-LOAN-001 (US-23.5 / FR-017): a committed loan binds one copy.
--
-- Expand-only. The non-unique copy index from the copies migration becomes a
-- partial UNIQUE index, so at most one open loan exists per copy (a prototype
-- loan with no copy_id is outside the index). The custody event check gains the
-- two loan events, so a loan and its return append custody versions like a
-- retirement does. No existing row is rewritten.
BEGIN;

DROP INDEX IF EXISTS public.idx_library_borrowings_copy_open;

CREATE UNIQUE INDEX library_borrowings_copy_open_key
  ON public.library_borrowings (copy_id)
  WHERE returned_date IS NULL AND copy_id IS NOT NULL;

ALTER TABLE public.library_copy_custody
  DROP CONSTRAINT IF EXISTS library_copy_custody_event_check;

ALTER TABLE public.library_copy_custody
  ADD CONSTRAINT library_copy_custody_event_check
  CHECK (event IN ('registered', 'loaned', 'returned', 'retired'));

COMMIT;
