-- R33 concurrency backstop for the single-student enrollment create path
-- (backend EnrollmentsMutationsService.create).
--
-- The existing UNIQUE(student_id, academic_year_id, term_id) never fires on that
-- path because create() leaves term_id NULL and Postgres treats NULLs as
-- distinct, so two concurrent POST /enrollments (a double-click, or an
-- offline-sync replay racing a manual create) both pass the non-atomic
-- checkExisting() read and both INSERT a duplicate active enrollment — double
-- roster + double fee generation. This partial unique index on the natural key
-- (scoped to live, active rows) makes the app-level idempotency guard atomic:
-- the loser of the race hits this constraint (P2002) and the service returns the
-- winner's row instead of duplicating.
--
-- NOTE (owner): if any active duplicates already exist the index build fails.
-- Pre-launch data is tiny; dedupe first (keep the earliest row per group) if so:
--   DELETE FROM public.student_enrollments a USING public.student_enrollments b
--   WHERE a.deleted_at IS NULL AND b.deleted_at IS NULL
--     AND a.status IN ('enrolled','active') AND b.status IN ('enrolled','active')
--     AND a.student_id = b.student_id AND a.class_section_id = b.class_section_id
--     AND a.academic_year_id = b.academic_year_id AND a.created_at > b.created_at;
CREATE UNIQUE INDEX IF NOT EXISTS student_enrollments_active_unique
  ON public.student_enrollments (student_id, class_section_id, academic_year_id)
  WHERE deleted_at IS NULL AND status IN ('enrolled', 'active');
