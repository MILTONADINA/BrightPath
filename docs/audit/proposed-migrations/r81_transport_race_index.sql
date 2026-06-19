-- R81 transport double-book race — OWNER-GATED, PROPOSE-ONLY (do NOT place in
-- supabase/migrations/; a file there auto-applies on deploy). Closes the
-- residual cross-transaction race in TransportAssignmentsService.assignStudentToRoute:
-- the application now serialises the active-assignment existence-check + create
-- inside one $transaction, but two concurrent transactions on separate
-- connections can still each pass the check before either commits, double-booking
-- a student onto two routes. This partial unique index makes the second commit
-- fail with P2002, which the service maps to the same 400.
--
-- Partial on is_active so a student's historical (ended) assignments do not
-- collide — only one ACTIVE assignment per (tenant, student) is allowed.
--
-- Pre-flight de-dup audit (must return 0 rows before the CREATE; if not, retire
-- the older duplicate rows by setting is_active=false + end_date first):
--   SELECT tenant_id, student_id, count(*)
--     FROM public.transport_assignments
--     WHERE is_active = true
--     GROUP BY 1, 2 HAVING count(*) > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uniq_transport_active_student
  ON public.transport_assignments (tenant_id, student_id)
  WHERE is_active;
