-- Feature 96 FR-006 (BP-BLUEPRINT-0472-001, BP-LEARNER-ONBOARD-BATCH-001).
--
-- The roster batch accepts minimum learner data only: name, school learner
-- number, period, cohort and status. Date of birth and sex are collected only
-- when the LB-08 matrix requires them, and the current LB-08 proposal
-- (docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md,
-- FIRST_SCHOOL_PORTAL_V1.md section 5) does not require either.
--
-- public.students still declared date_of_birth and gender NOT NULL, so the
-- batch rejected such a learner with ENROLMENT.BATCH.FIELDS_REQUIRED and a
-- staging onboarding journey failed on exactly that. This migration only
-- relaxes the two constraints; it rewrites no rows and invents no value.
-- A NULL means "not recorded", never a fabricated date or sex.
--
-- There is no CHECK constraint on students.gender to preserve (the baseline
-- declares the column without one), so nothing else about the column changes.
--
-- RLS is unchanged: public.students already has RLS enabled and this migration
-- adds no policy or grant.
--
-- ROLLBACK (manual, only if no NULL rows were written):
--   ALTER TABLE public.students ALTER COLUMN date_of_birth SET NOT NULL;
--   ALTER TABLE public.students ALTER COLUMN gender SET NOT NULL;
BEGIN;

ALTER TABLE public.students ALTER COLUMN date_of_birth DROP NOT NULL;
ALTER TABLE public.students ALTER COLUMN gender DROP NOT NULL;

COMMIT;
