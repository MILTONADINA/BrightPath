-- R77 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in supabase/migrations/;
-- a file there auto-applies on deploy). These partial unique indexes make the
-- R77 application-level existence-check guards race-proof (close the TOCTOU
-- window between the read and the write). Run the pre-flight de-dup audit first;
-- a CREATE UNIQUE INDEX FAILS if duplicate rows already exist.
--
-- Pre-flight (must return 0 rows before each CREATE):
--   SELECT tenant_id, student_id, date, count(*) FROM public.hostel_attendance
--     GROUP BY 1,2,3 HAVING count(*) > 1;
--   SELECT tenant_id, event_id, user_id, count(*) FROM public.event_attendees
--     WHERE user_id IS NOT NULL GROUP BY 1,2,3 HAVING count(*) > 1;
--   SELECT tenant_id, invoice_id, amount, payment_method, count(*) FROM public.payments
--     WHERE status = 'pending' GROUP BY 1,2,3,4 HAVING count(*) > 1;

-- R77-01: one hostel-attendance row per (tenant, student, day).
CREATE UNIQUE INDEX IF NOT EXISTS hostel_attendance_tenant_student_date
  ON public.hostel_attendance (tenant_id, student_id, date);

-- R77-04: one event-attendee row per (tenant, event, user).
CREATE UNIQUE INDEX IF NOT EXISTS event_attendees_tenant_event_user
  ON public.event_attendees (tenant_id, event_id, user_id)
  WHERE user_id IS NOT NULL;

-- R77-02: at most one in-flight pending payment per (tenant, invoice, amount,
-- method). Partial on status='pending' so settled/failed rows don't collide.
CREATE UNIQUE INDEX IF NOT EXISTS payments_one_pending_per_invoice_amount_method
  ON public.payments (tenant_id, invoice_id, amount, payment_method)
  WHERE status = 'pending' AND deleted_at IS NULL;
