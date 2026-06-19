-- ============================================================================
-- Migration: R85 assignment unique indexes (PROPOSED / OWNER-GATED)
-- Date: 2026-06-19
--
-- ⚠️  OWNER-GATED — PROPOSE-ONLY. DO NOT AUTO-APPLY.
--     These indexes touch production constraints and will FAIL if existing data
--     already violates either invariant (duplicate active instructor rows, or
--     duplicate invigilator rows). The owner must:
--       1. Run the de-dup audit queries below and reconcile any offending rows.
--       2. Apply this migration in a maintenance window.
--     The backend already guards both writes at the application layer:
--       - tvet_unit_instructor.service.ts wraps find+create in $transaction and
--         catches P2002 -> returns the existing row (idempotent).
--       - university-exam-venues.service.ts wraps find+create in $transaction
--         and catches P2002 -> maps to the same ConflictException.
--     So both services behave correctly BOTH before and after this lands; these
--     indexes are the durable, race-proof backstop that closes the TOCTOU
--     window the application-layer $transaction only narrows.
--
-- Context:
--   FINDING (r85-1) — tvet_unit_instructor_assignments.assign() guarded a
--     duplicate (competency_unit_id, instructor_id) pair with a findFirst
--     pre-check whose claimed unique constraint never existed → the P2002 catch
--     was dead and concurrent assigns could double-insert active rows.
--
--   FINDING (r85-2) — university_exam_invigilators.assignInvigilator() guarded
--     duplicate (timetable_slot, staff) pairs with a findFirst pre-check; the
--     backstop unique index referenced by the code (r74) was never shipped, so
--     the P2002 catch could never fire and concurrent assigns double-inserted.
--
--   tvet columns (tenant_id, competency_unit_id, instructor_id) are all NOT
--   NULL in the DDL → a plain UNIQUE index suffices.
--   university columns tertiary_exam_timetable_id and staff_id are NULLABLE in
--   the DDL → a PARTIAL UNIQUE index scoped to non-null keys is required
--   (matching webhook_logs idempotency index 20260612000000_*.sql). We do NOT
--   use CONCURRENTLY: the repo's migrations run inside a transaction, where
--   CONCURRENTLY is illegal.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PRE-FLIGHT AUDIT (run manually BEFORE applying — each must return 0 rows):
--
--   -- r85-1: duplicate active TVET instructor assignments
--   SELECT tenant_id, competency_unit_id, instructor_id, count(*)
--   FROM public.tvet_unit_instructor_assignments
--   GROUP BY 1, 2, 3 HAVING count(*) > 1;
--
--   -- r85-2: duplicate invigilator assignments (non-null keys only)
--   SELECT tenant_id, tertiary_exam_timetable_id, staff_id, count(*)
--   FROM public.university_exam_invigilators
--   WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL
--   GROUP BY 1, 2, 3 HAVING count(*) > 1;
-- ----------------------------------------------------------------------------

-- r85-1 — one instructor per competency unit per tenant (all columns NOT NULL).
CREATE UNIQUE INDEX IF NOT EXISTS
    tvet_unit_instructor_assignments_unit_instructor_key
    ON public.tvet_unit_instructor_assignments
       (tenant_id, competency_unit_id, instructor_id);

-- r85-2 — one invigilator (staff) per exam timetable slot per tenant.
-- PARTIAL: both join columns are NULLABLE, so scope the constraint to rows
-- where both are present (NULL keys are not meaningful duplicates).
CREATE UNIQUE INDEX IF NOT EXISTS
    university_exam_invigilators_slot_staff_key
    ON public.university_exam_invigilators
       (tenant_id, tertiary_exam_timetable_id, staff_id)
    WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL;
