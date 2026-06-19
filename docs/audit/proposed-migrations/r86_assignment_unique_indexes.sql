-- ============================================================================
-- Migration: R86 idempotency / race unique indexes (PROPOSED / OWNER-GATED)
-- Date: 2026-06-19
--
-- ⚠️  OWNER-GATED — PROPOSE-ONLY. DO NOT AUTO-APPLY.
--     These indexes touch production constraints and will FAIL if existing data
--     already violates either invariant (duplicate exam-timetable rows, or
--     duplicate active library reservations). The owner must:
--       1. Run the de-dup audit queries below and reconcile any offending rows.
--       2. Apply this migration in a maintenance window.
--     The backend already guards both writes at the application layer:
--       - university-exams.service.ts createTimetableEntry() dedups on the
--         natural key (tenant_id, exam_period_id, course_offering_id) and
--         returns the existing row on hit (idempotent).
--       - library-circulation.service.ts createReservation() wraps find+create
--         in a $transaction and catches P2002 -> returns the existing active
--         reservation (idempotent).
--     So both services behave correctly BOTH before and after this lands; these
--     indexes are the durable, race-proof backstop that closes the TOCTOU
--     window the application-layer pre-check / $transaction only narrows.
--
-- Context:
--   FINDING (r86-1) — university_exam_timetable.createTimetableEntry() had no
--     dedup: a retry / double-submit double-inserted a timetable row for the
--     same (tenant, exam period, course offering), so the same course showed up
--     twice in the exam schedule.
--
--   FINDING (r86-2) — library_reservations.createReservation() guarded a
--     duplicate active reservation with a bare findFirst-then-create whose
--     TOCTOU window let two concurrent reservations (double-click / retry) both
--     miss the pre-check and double-insert an active hold on the same book for
--     the same student.
--
--   Both natural keys involve NULLABLE columns (timetable exam_period_id /
--   course_offering_id; reservations student_id / status) → a PARTIAL UNIQUE
--   index scoped to the meaningful (non-null / active) rows is required
--   (matching webhook_logs idempotency index 20260612000000_* and r85's
--   invigilator index). We do NOT use CONCURRENTLY: the repo's migrations run
--   inside a transaction, where CONCURRENTLY is illegal.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PRE-FLIGHT AUDIT (run manually BEFORE applying — each must return 0 rows):
--
--   -- r86-1: duplicate exam-timetable entries (non-null keys only)
--   SELECT tenant_id, exam_period_id, course_offering_id, count(*)
--   FROM public.university_exam_timetable
--   WHERE exam_period_id IS NOT NULL AND course_offering_id IS NOT NULL
--   GROUP BY 1, 2, 3 HAVING count(*) > 1;
--
--   -- r86-2: duplicate ACTIVE library reservations (non-null student only)
--   SELECT tenant_id, book_id, student_id, count(*)
--   FROM public.library_reservations
--   WHERE student_id IS NOT NULL AND status = 'active'
--   GROUP BY 1, 2, 3 HAVING count(*) > 1;
-- ----------------------------------------------------------------------------

-- r86-1 — one timetable entry per (tenant, exam period, course offering).
-- PARTIAL: exam_period_id and course_offering_id are NULLABLE, so scope the
-- constraint to rows where both join keys are present.
CREATE UNIQUE INDEX IF NOT EXISTS
    university_exam_timetable_period_course_key
    ON public.university_exam_timetable
       (tenant_id, exam_period_id, course_offering_id)
    WHERE exam_period_id IS NOT NULL AND course_offering_id IS NOT NULL;

-- r86-2 — one ACTIVE reservation per (tenant, book, student).
-- PARTIAL: student_id and status are NULLABLE, so scope the constraint to
-- active student holds (a cancelled/fulfilled hold is not a live duplicate, and
-- staff-borrower holds have a NULL student_id).
CREATE UNIQUE INDEX IF NOT EXISTS
    library_reservations_active_book_student_key
    ON public.library_reservations
       (tenant_id, book_id, student_id)
    WHERE student_id IS NOT NULL AND status = 'active';
