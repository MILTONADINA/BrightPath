-- R37: close the TVET unit-instructor double-assign race (LOW).
--
-- TvetUnitInstructorService.assign (backend tvet-unit-instructor.service.ts)
-- enforces "one assignment per (tenant, competency_unit, instructor)" via a
-- findFirst-then-create/reactivate inside a READ COMMITTED transaction plus a
-- `catch P2002 -> return existing`, referencing a unique index that was never
-- created. Two concurrent POST assign() for the same triple both miss the
-- non-locking findFirst and both INSERT an is_active=true row; with no unique
-- index neither raises P2002 (dead catch), so duplicate active assignments
-- commit, breaking the one-per-(unit,instructor) invariant.
--
-- A FULL unique on the triple is correct: assign() treats an existing INACTIVE
-- row as present and reactivates it (never inserts a second), so at most one row
-- per triple should exist, active or not. The loser of the race then hits P2002
-- and returns the winner's row.
--
-- NOTE (owner): if any triple is already duplicated the build fails; pre-launch
-- data is tiny — dedupe (keep the earliest / active row) first.
CREATE UNIQUE INDEX IF NOT EXISTS uniq_tvet_unit_instructor
  ON public.tvet_unit_instructor_assignments (tenant_id, competency_unit_id, instructor_id);
