-- R79 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in supabase/migrations/;
-- a file there auto-applies on deploy). Makes the R79 application-level
-- existence-check guards race-proof (closes the read-then-insert TOCTOU window).
--
-- NOTE: the broadcast-dispatch and parentToSchool dedups are recency-WINDOW
-- natural-key reads (no stable unique key over a time window), so they cannot be
-- enforced by a column unique index — the durable form is a client-idempotency-key
-- column + @@unique + P2002 catch (a larger app+schema change). Only payment_plans
-- gets an index here.
--
-- Pre-flight (must return 0 rows before the CREATE):
--   SELECT tenant_id, student_id, start_date, frequency, count(*)
--     FROM public.payment_plans
--     WHERE status = 'active' AND deleted_at IS NULL
--     GROUP BY 1,2,3,4 HAVING count(*) > 1;

-- R79-01: at most one ACTIVE payment plan per (tenant, student, start, frequency).
-- Partial on status='active' AND deleted_at IS NULL so superseded/cancelled plans
-- and a student's later plans don't collide.
CREATE UNIQUE INDEX IF NOT EXISTS payment_plans_one_active_per_student_start_freq
  ON public.payment_plans (tenant_id, student_id, start_date, frequency)
  WHERE status = 'active' AND deleted_at IS NULL;
