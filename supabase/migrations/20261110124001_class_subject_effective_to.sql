-- FR-002 (BP-ACADEMIC-ASSIGNMENT-001): a teacher's subject assignment to a class
-- section carries an optional effective end date. A teacher acting after the
-- assignment expires is denied by the teaching-relationship loader. NULL means
-- open-ended, so existing rows keep their current meaning: nothing is backfilled
-- and no history is rewritten.
ALTER TABLE public.class_subjects
  ADD COLUMN IF NOT EXISTS effective_to date;
