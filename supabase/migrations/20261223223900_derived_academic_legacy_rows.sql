-- Derived academic rows (BM-085, PROVISIONAL until the owner confirms).
--
-- The old terms, subjects and grade_levels rows that attendance, grades and the
-- roster read are written from what a granted administrator publishes, in the
-- publishing transaction. A derived row names its source; a row with no source
-- was typed and is never overwritten or adopted.
--
-- Forward recovery: additive. To undo, stop writing the derived rows (deploy the
-- previous application), then in a new migration drop the three source columns
-- and the index. Restore NOT NULL on grade_levels.education_level only after
-- giving every NULL row a value; derived rows are the only NULL ones.

ALTER TABLE public.terms
  ADD COLUMN source_calendar_organization_id uuid;
COMMENT ON COLUMN public.terms.source_calendar_organization_id IS
  'School whose published calendar version wrote this term; NULL for a typed term.';

ALTER TABLE public.subjects
  ADD COLUMN source_subject_key uuid,
  ADD COLUMN source_organization_id uuid;
COMMENT ON COLUMN public.subjects.source_subject_key IS
  'Stable identity of the published subject that wrote this row; NULL for a typed subject.';
COMMENT ON COLUMN public.subjects.source_organization_id IS
  'School whose published subject version wrote this row; NULL for a typed subject.';

CREATE UNIQUE INDEX subjects_source_subject_key
  ON public.subjects (tenant_id, source_subject_key)
  WHERE source_subject_key IS NOT NULL;

ALTER TABLE public.grade_levels
  ADD COLUMN source_record varchar(40)
    CONSTRAINT grade_levels_source_record_check
    CHECK (source_record = 'academic_level_structure');
COMMENT ON COLUMN public.grade_levels.source_record IS
  'Kind of published record that wrote this row; NULL for a typed grade level.';

-- A level structure states no education level; a derived row says so.
ALTER TABLE public.grade_levels
  ALTER COLUMN education_level DROP NOT NULL;
