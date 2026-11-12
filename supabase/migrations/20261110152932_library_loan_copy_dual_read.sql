-- BP-LIBRARY-LOAN-DUAL-READ-001 (US-23.5 / FR-017): a copy-bound loan no longer
-- needs a legacy library_books row. The loanable unit is the copy; its title is
-- derived through library_copies.title_id.
--
-- Expand-only. library_borrowings.book_id becomes nullable so a loan of a copy
-- of a title that has no legacy book row can be written. Every existing row
-- keeps its book_id. A CHECK requires that each loan names a legacy book or a
-- copy, so a row bound to neither cannot be written. No row is rewritten and no
-- table is dropped. RLS and tenant_id are inherited from the existing table.
BEGIN;

ALTER TABLE public.library_borrowings
  ALTER COLUMN book_id DROP NOT NULL;

ALTER TABLE public.library_borrowings
  DROP CONSTRAINT IF EXISTS library_borrowings_target_check;

ALTER TABLE public.library_borrowings
  ADD CONSTRAINT library_borrowings_target_check
  CHECK (book_id IS NOT NULL OR copy_id IS NOT NULL);

COMMIT;
