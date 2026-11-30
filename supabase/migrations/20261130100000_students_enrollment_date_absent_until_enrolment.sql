-- PROFILE-R2 Q25 (row 50, BP-LEARNER-ONBOARD-001): a learner who is onboarded but not
-- yet enrolled has no enrolment date. The date is set by BP-ENROLMENT-CREATE-001 when
-- enrolment happens; onboarding invents no date and no placeholder.
--
-- public.students.enrollment_date was declared NOT NULL by the baseline, so a
-- learner-only record could not be stored. This migration only relaxes that
-- constraint. It rewrites no row, backfills no value and adds no policy or grant:
-- public.students already has RLS enabled.
--
-- Readers: a NULL means "not enrolled yet". Consumers of students.enrollment_date
-- must treat NULL as absent (no fabricated enrolment).
--
-- ROLLBACK (manual, only if no NULL rows were written):
--   ALTER TABLE public.students ALTER COLUMN enrollment_date SET NOT NULL;
BEGIN;

ALTER TABLE public.students ALTER COLUMN enrollment_date DROP NOT NULL;

COMMIT;
