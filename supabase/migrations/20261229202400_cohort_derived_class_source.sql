-- BP-ACADEMIC-COHORT-001 (feature 31 FR-005.b; PROVISIONAL, ledger BM-081 and
-- BM-085): publishing a cohort version derives one class and one class section.
--
-- A derived row is marked with the cohort's stable identity (cohort_key), one row
-- per cohort and academic year. Typed rows keep NULL. Additive only: two nullable
-- columns and two partial unique indexes; no existing row is read or rewritten,
-- and no existing constraint, grant or row-security policy changes. cohort_key is
-- not unique in academic_cohort_versions, so there is no foreign key.
--
-- Forward recovery: a faulty release is rolled back by deploying the previous
-- application, which does not read these columns. The columns and indexes stay; a
-- wrong derived row is corrected by superseding its cohort version.
BEGIN;

ALTER TABLE public.classes
  ADD COLUMN IF NOT EXISTS source_cohort_key uuid;

ALTER TABLE public.class_sections
  ADD COLUMN IF NOT EXISTS source_cohort_key uuid;

CREATE UNIQUE INDEX IF NOT EXISTS classes_source_cohort_year_key
  ON public.classes (tenant_id, organization_id, source_cohort_key, academic_year_id)
  WHERE source_cohort_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS class_sections_source_cohort_year_key
  ON public.class_sections (tenant_id, source_cohort_key, academic_year_id)
  WHERE source_cohort_key IS NOT NULL;

COMMIT;
