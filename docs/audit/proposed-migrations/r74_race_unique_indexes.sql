-- ============================================================================
-- Migration: R74 race-proof partial unique indexes (PROPOSED / OWNER-GATED)
-- Date: 2026-06-16
--
-- ⚠️  OWNER-GATED — PROPOSE-ONLY. DO NOT AUTO-APPLY.
--     This migration touches production constraints and may FAIL if existing
--     data already violates either invariant (duplicate invigilator rows, or a
--     tenant with >1 is_current academic year). The owner must:
--       1. Run the de-dup audit queries below and reconcile any offending rows.
--       2. Apply this migration in a maintenance window.
--     The backend already guards both writes at the application layer; these
--     indexes are the durable, race-proof backstop. The services catch Prisma
--     P2002 and surface the existing Conflict/"already current" path, so they
--     behave correctly BOTH before and after this migration lands.
--
-- Purpose:
--   FINDING #14 — university_exam_invigilators.assignInvigilator() guards
--     duplicate (timetable_slot, staff) pairs with a findFirst pre-check. That
--     is a TOCTOU read-then-create: two concurrent assigns both pass the check
--     and double-insert. A UNIQUE key turns the race into a P2002 the service
--     maps back to ConflictException.
--
--   FINDING #15 — academic_years enforces "exactly one is_current per tenant"
--     inside a $transaction (unset-others -> create). Under READ COMMITTED two
--     concurrent activations can interleave and both end up current. A partial
--     UNIQUE index on (tenant_id) WHERE is_current = true makes the losing
--     transaction fail with P2002 instead.
--
-- Both columns are nullable in finding #14, so we use PARTIAL unique indexes
-- scoped to non-null keys — matching the repo's webhook_logs idempotency index
-- (20260612000000_webhook_logs_event_id_unique.sql). We do NOT use CONCURRENTLY:
-- the repo's migrations run inside a transaction, where CONCURRENTLY is illegal.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PRE-FLIGHT AUDIT (run manually BEFORE applying — must each return 0 rows):
--
--   -- Finding #14: duplicate invigilator assignments
--   SELECT tertiary_exam_timetable_id, staff_id, count(*)
--   FROM public.university_exam_invigilators
--   WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL
--   GROUP BY 1, 2 HAVING count(*) > 1;
--
--   -- Finding #15: tenants with more than one current academic year
--   SELECT tenant_id, count(*)
--   FROM public.academic_years
--   WHERE is_current = true
--   GROUP BY 1 HAVING count(*) > 1;
-- ----------------------------------------------------------------------------

-- FINDING #14 — one invigilator (staff) per exam timetable slot.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilators_slot_staff_key
    ON public.university_exam_invigilators (tertiary_exam_timetable_id, staff_id)
    WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL;

-- FINDING #15 — at most one current academic year per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS academic_years_one_current_per_tenant
    ON public.academic_years (tenant_id)
    WHERE is_current = true;
