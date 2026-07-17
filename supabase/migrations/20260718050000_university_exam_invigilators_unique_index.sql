-- R38 (deterministic missing-unique-index drain): enforce "one invigilator
-- assignment per (slot, staff) per tenant". university-exam-venues.service.ts
-- assignInvigilator dedups via findFirst-then-create inside a $transaction plus a
-- P2002 catch -> ConflictException, referencing this partial unique index (named
-- in the code comment) — but it was never applied. Two concurrent assigns for
-- the same (tertiary_exam_timetable_id, staff_id) both pass the non-locking
-- findFirst and both INSERT; with no unique index neither raises P2002 (dead
-- catch), so the staff member is double-booked to invigilate one slot. With this
-- index the loser hits P2002 and the caller maps it to the same 409 Conflict.
--
-- NOTE (owner): if a (slot, staff) pair is already duplicated the build fails;
-- collapse duplicates first.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilators_slot_staff_key
  ON public.university_exam_invigilators (tenant_id, tertiary_exam_timetable_id, staff_id)
  WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL;
