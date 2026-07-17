-- R36: close the transport double-booking race.
--
-- createStudentAssignmentGuarded (backend
-- transport-assignment-idempotency.helper.ts) enforces the "one active
-- assignment per student" invariant via a check-then-insert inside a READ
-- COMMITTED transaction, plus a `catch P2002 -> 400` in the caller. But the
-- partial unique index it relies on (uniq_transport_active_student) was never
-- created — so two concurrent POST /transport/assignments for the same student
-- both pass the non-locking existence check (neither sees the other's
-- uncommitted insert) and both succeed, double-booking the student onto two
-- routes (getTransportStats.studentsUsingTransport then double-counts, and the
-- student is mis-routed). The P2002 catch was dead code with no constraint to
-- fire it.
--
-- This index makes the constraint real: at most one is_active = true
-- transport_assignments row per student. The loser of the race hits P2002 and
-- the caller returns 400. student_id is a globally-unique PK (one tenant per
-- student), so scoping the partial index on student_id alone is sufficient.
--
-- NOTE (owner): if any student already has >1 active assignment the build fails.
-- Pre-launch data is tiny; deactivate the duplicates (keep the earliest) first:
--   UPDATE public.transport_assignments t SET is_active = false
--   FROM public.transport_assignments k
--   WHERE t.student_id = k.student_id AND t.is_active AND k.is_active
--     AND t.created_at > k.created_at;
CREATE UNIQUE INDEX IF NOT EXISTS uniq_transport_active_student
  ON public.transport_assignments (student_id)
  WHERE is_active = true;
