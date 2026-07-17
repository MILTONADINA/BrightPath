-- R38 (deterministic missing-unique-index drain): enforce "one active
-- reservation per (book, student) per tenant". The library reserve path
-- (library.helpers.ts createActiveReservationGuarded + library-circulation)
-- dedups via findFirst-then-create inside a $transaction plus a P2002 catch that
-- returns the existing active row, referencing this partial unique index — but
-- it was never applied. Two concurrent reserve calls for the same (book,student)
-- both pass the non-locking findFirst and both INSERT status='active'; with no
-- unique index neither raises P2002 (dead catch), so a student double-holds a
-- title. With this index the loser hits P2002 and returns the existing row.
--
-- NOTE (owner): if a (book_id, student_id) pair already has >1 active reservation
-- the build fails; collapse duplicates (keep earliest) first.
CREATE UNIQUE INDEX IF NOT EXISTS uq_library_reservations_active
  ON public.library_reservations (book_id, student_id, tenant_id)
  WHERE status = 'active';
