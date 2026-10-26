-- R-LIB1: legacy holds must carry a school in the validated shape check.
-- Keep earlier migrations immutable; the R37 trigger derives the school for
-- valid legacy inserts, while this check rejects unresolved cross-tenant holds.
-- Rollback: restore library_reservations_shape_check from the R38 migration.
BEGIN;
ALTER TABLE public.library_reservations
  DROP CONSTRAINT library_reservations_shape_check;
ALTER TABLE public.library_reservations
  ADD CONSTRAINT library_reservations_shape_check CHECK (
    (
      target_kind IS NULL
      AND book_id IS NOT NULL
      AND organization_id IS NOT NULL
    )
    OR (
      target_kind IS NOT NULL
      AND target_id IS NOT NULL
      AND book_id IS NULL
      AND organization_id IS NOT NULL
      AND intent_id IS NOT NULL
      AND (student_id IS NOT NULL) <> (staff_id IS NOT NULL)
      AND status IS NOT NULL
      AND status IN ('active', 'cancelled', 'expired', 'fulfilled')
    )
  );
COMMIT;
