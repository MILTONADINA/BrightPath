-- STRUCT-PROG-005 (features/feature-02-academic-structure.md), audit J084.
-- A tertiary programme version can name the academic_programs record it belongs
-- to. Additive: nullable, no default, no row is written, mapped or rewritten.
-- Forward recovery: the column is new. To withdraw it, ship a later migration
-- that drops the constraint and the column; export the column first if any
-- version has been filed under a programme.
BEGIN;

ALTER TABLE public.tertiary_programme_versions
  ADD COLUMN academic_program_id uuid,
  ADD CONSTRAINT tertiary_programme_versions_programme_fkey
    FOREIGN KEY (tenant_id, academic_program_id)
    REFERENCES public.academic_programs(tenant_id, id) ON DELETE NO ACTION;

COMMIT;
