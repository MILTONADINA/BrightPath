-- R45 (concurrency-cas): enforce "one ACTIVE (status='enrolled') enrollment per
-- (tenant, student, course, semester)" on student_course_enrollments. Both enrol
-- paths — SubjectsEnrollmentsService.enroll (semester_id NULL) and
-- GradesEnrollmentsService.createEnrollment (semester_id set) — do a NON-atomic
-- findFirst→create with no unique constraint (schema had only @@index([tenant_id])).
-- Two concurrent enrols for the same natural key both pass the non-locking
-- findFirst and both INSERT status='enrolled' → roster inflation / ghost
-- enrollment (grades path double-counts GPA credit hours). Both services now
-- resolve the race via insertEnrollmentIdempotent's P2002 catch referencing THIS
-- index (returns the concurrent winner's row instead of a 500/duplicate).
--
-- NULLS NOT DISTINCT (Postgres 15+) makes the subject-enrollment rows (semester_id
-- IS NULL) collide too — otherwise Postgres treats every NULL semester as
-- distinct and the subjects path would remain unprotected.
--
-- Dedup existing active duplicates first (keep the earliest per natural key,
-- soft-withdraw the rest) so CREATE UNIQUE INDEX does not fail on legacy data the
-- pre-fix race may already have produced.

BEGIN;

WITH ranked AS (
  SELECT id,
         row_number() OVER (
           PARTITION BY tenant_id, student_id, course_id, semester_id
           ORDER BY created_at ASC, id ASC
         ) AS rn
  FROM public.student_course_enrollments
  WHERE status = 'enrolled'
)
UPDATE public.student_course_enrollments e
SET status = 'withdrawn', updated_at = now()
FROM ranked r
WHERE e.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS student_course_enrollments_active_unique
  ON public.student_course_enrollments (
    tenant_id, student_id, course_id, semester_id
  )
  NULLS NOT DISTINCT
  WHERE status = 'enrolled';

COMMIT;
