-- STRUCT-SUBJ-007/008 (features/feature-02-academic-structure.md), audit J115.
-- Core or optional per grade level or programme, with an effective date.
-- Nothing is rewritten: rows made before this keep null in all three columns and
-- are read as the school-wide record.
-- Forward recovery: ship a later migration that drops the trigger and function,
-- restores subject_catalogue_versions_version_key and drops the columns; export
-- cohort records first.
BEGIN;

ALTER TABLE public.subject_catalogue_drafts
  ADD COLUMN grade_level_id uuid,
  ADD COLUMN program_id     uuid,
  ADD COLUMN effective_from date,
  ADD CONSTRAINT subject_catalogue_drafts_one_cohort
    CHECK (num_nonnulls(grade_level_id, program_id) <= 1),
  ADD CONSTRAINT subject_catalogue_drafts_cohort_dated
    CHECK ((num_nonnulls(grade_level_id, program_id) = 1) = (effective_from IS NOT NULL));

ALTER TABLE public.subject_catalogue_versions
  ADD COLUMN grade_level_id uuid,
  ADD COLUMN program_id     uuid,
  ADD COLUMN effective_from date;

ALTER TABLE public.subject_catalogue_versions
  DROP CONSTRAINT subject_catalogue_versions_version_key,
  ADD CONSTRAINT subject_catalogue_versions_version_key
    UNIQUE NULLS NOT DISTINCT
      (tenant_id, organization_id, subject_code, grade_level_id, program_id, version_no);

-- A publication carries the drafted cohort and date. A composite foreign key
-- would skip its check on the null half, so the trigger compares them.
CREATE OR REPLACE FUNCTION public.subject_catalogue_cohort_matches()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.subject_catalogue_drafts d
     WHERE d.id = NEW.draft_id
       AND d.grade_level_id IS NOT DISTINCT FROM NEW.grade_level_id
       AND d.program_id IS NOT DISTINCT FROM NEW.program_id
       AND d.effective_from IS NOT DISTINCT FROM NEW.effective_from
  ) THEN
    RAISE EXCEPTION 'a publication carries the drafted cohort and date'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER subject_catalogue_versions_cohort
  BEFORE INSERT ON public.subject_catalogue_versions
  FOR EACH ROW EXECUTE FUNCTION public.subject_catalogue_cohort_matches();

REVOKE ALL ON FUNCTION public.subject_catalogue_cohort_matches()
  FROM PUBLIC, anon, authenticated;

COMMIT;
