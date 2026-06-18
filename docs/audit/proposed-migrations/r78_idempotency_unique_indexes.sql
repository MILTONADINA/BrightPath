-- R78 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in supabase/migrations/;
-- a file there auto-applies on deploy). These partial/expression unique indexes
-- make the R78 application-level existence-check guards race-proof (close the
-- TOCTOU window between the read and the write). Run the pre-flight de-dup audit
-- first; a CREATE UNIQUE INDEX FAILS if duplicate rows already exist.
--
-- NOTE: the conversations direct-thread dedup (R78) cannot be enforced by a
-- column unique index — its natural key is the *participant set* (a many-to-many
-- over conversation_participants), so the application-level guard
-- (existingDirectConv) is the only practical enforcement. No index here for it.
--
-- Pre-flight (each must return 0 rows before its CREATE):
--   SELECT tenant_id, student_id, vaccine_name, COALESCE(dose_number,-1) dn,
--          administration_date, count(*)
--     FROM public.immunization_records
--     GROUP BY 1,2,3,4,5 HAVING count(*) > 1;
--   SELECT tenant_id, student_id, leave_start, count(*)
--     FROM public.exeat_requests
--     WHERE status = 'pending'
--     GROUP BY 1,2,3 HAVING count(*) > 1;

-- R78-01: one immunization record per (tenant, student, vaccine, dose, date).
-- dose_number is nullable; COALESCE(-1) folds NULL doses into one slot so two
-- NULL-dose duplicates collide (a plain unique index treats NULLs as distinct).
CREATE UNIQUE INDEX IF NOT EXISTS immunization_records_natural_key
  ON public.immunization_records
     (tenant_id, student_id, vaccine_name, COALESCE(dose_number, -1), administration_date);

-- R78-02: at most one in-flight pending exeat per (tenant, student, leave_start).
-- Partial on status='pending' so approved/rejected/returned rows don't collide
-- (a student may legitimately have many historical exeats).
CREATE UNIQUE INDEX IF NOT EXISTS exeat_requests_one_pending_per_student_start
  ON public.exeat_requests (tenant_id, student_id, leave_start)
  WHERE status = 'pending';
