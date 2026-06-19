-- R80 — OWNER-GATED, PROPOSE-ONLY (do NOT place in supabase/migrations/; a file
-- there auto-applies on deploy). Two groups: (A) partial unique indexes that make
-- the R80 read-then-write idempotency guards race-proof (catch P2002 instead of
-- the TOCTOU window); (B) a storage-config action (not SQL) for the report-cards
-- PII leak.
--
-- ============================================================================
-- (A) IDEMPOTENCY INDEXES — run each pre-flight de-dup audit first (must be 0).
-- ============================================================================
--
-- Pre-flight:
--   SELECT tenant_id, metadata->>'assessment_id' a, count(*) FROM public.notifications
--     WHERE metadata->>'type'='grade_release' GROUP BY 1,2 HAVING count(*)>1;
--   SELECT tenant_id, student_id, term_id, recipient_email, count(*)
--     FROM public.report_card_email_log WHERE status <> 'failed'
--     GROUP BY 1,2,3,4 HAVING count(*)>1;
--   SELECT tenant_id, name, subject_id, class_section_id, term_id, count(*)
--     FROM public.assessments
--     WHERE subject_id IS NOT NULL AND class_section_id IS NOT NULL AND term_id IS NOT NULL
--     GROUP BY 1,2,3,4,5 HAVING count(*)>1;

-- R80-01: one grade-release fan-out per (tenant, assessment).
CREATE UNIQUE INDEX IF NOT EXISTS notifications_one_grade_release_per_assessment
  ON public.notifications (tenant_id, (metadata->>'assessment_id'))
  WHERE metadata->>'type' = 'grade_release';

-- R80-02: one non-failed report-card email per (tenant, student, term, recipient).
CREATE UNIQUE INDEX IF NOT EXISTS report_card_email_log_one_per_recipient
  ON public.report_card_email_log (tenant_id, student_id, term_id, recipient_email)
  WHERE status <> 'failed';

-- R80-03: one assessment per natural key (partial — nullable FKs are distinct).
CREATE UNIQUE INDEX IF NOT EXISTS assessments_natural_key
  ON public.assessments (tenant_id, name, subject_id, class_section_id, term_id)
  WHERE subject_id IS NOT NULL AND class_section_id IS NOT NULL AND term_id IS NOT NULL;

-- ============================================================================
-- (B) STORAGE — NOT SQL, a Supabase storage-config action.
-- ============================================================================
-- The 'report-cards' bucket must be made PRIVATE (Supabase Dashboard > Storage)
-- and given a tenant-scoped storage RLS policy. R80 already switched the producer
-- (report.processor.ts) off getPublicUrl to a time-limited createSignedUrl, so it
-- keeps working once the bucket is private — but until the bucket is flipped, the
-- objects remain world-readable directly. Gold-standard follow-up: a guarded
-- GET /report-cards/:id/download that asserts ownership and mints a short-lived
-- signed url on demand (mirrors FilesService.getFile), and drop the stored URL.
