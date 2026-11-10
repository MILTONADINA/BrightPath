-- feature-40 FR-016 (BP-UX-PLAIN-CONTENT-001), CTO decision 1 (2026-11-10):
-- single-part names (mononyms) are valid in the target countries, so a learner
-- without a surname must be storable. last_name becomes NULLABLE.
--
-- The column may never hold an empty or whitespace-only string: "no surname"
-- is NULL, never ''. The CHECK enforces that at the database for every writer,
-- including the service_role path that bypasses RLS.
--
-- Existing rows are not rewritten: any row already holding a value keeps it.
ALTER TABLE public.students ALTER COLUMN last_name DROP NOT NULL;

ALTER TABLE public.students
  ADD CONSTRAINT students_last_name_not_blank
  CHECK (last_name IS NULL OR btrim(last_name) <> '');
