-- BPB-LMS-ASSIGNMENT-JOURNEY (feature 64) Rollout step (3): backfill historic
-- assignment_submissions rows into the journey tables (expand -> dual-write -> BACKFILL ->
-- read cutover -> contract). Additive only; the legacy rows are read and never changed.
--
-- Mapping (one historic submission = one attempt):
--   assignment_submissions.status 'draft'                        -> skipped (never submitted)
--   'submitted' | 'late' | 'graded' | 'returned'                 -> attempt_no = 1, COMMITTED
--   lateness fact v1: 'late' status, or receipt after the version due instant -> LATE + OPEN
--     review (FR-012: a typed review, never a penalty; LB-07-VALUES treatment 'none');
--     otherwise ON_TIME + NONE
--   score present and status 'graded'                            -> result_version = 1, PUBLISHED
--   score present and status 'returned'                          -> result_version = 1, RETURNED
--   any other status value                                       -> skipped (reported by the
--                                                                   verification query below)
-- An assignment with submissions but no assignment_versions row gets a legacy version_no = 1
-- snapshot (no publication row: the snapshot is not audience-visible by itself).
-- Only class-bound assignments with max_score > 0 are in journey scope (resolveJourneyAssignment);
-- other rows stay legacy-only and are reported by the verification query.
--
-- Idempotency: every backfilled row is keyed by the legacy submission id (attempt and result
-- intent_id = assignment_submissions.id; attempt idempotency_key = 'legacy-backfill:<id>'),
-- and every INSERT is guarded by NOT EXISTS plus ON CONFLICT DO NOTHING, so a re-run (or a
-- run after live dual-writes) inserts nothing twice. Work proceeds in batches of 500.
-- Statements are static (no dynamic EXECUTE). RLS is already enabled with deny-direct
-- policies on every journey table (20261110175817_lms_assignment_journey.sql).
--
-- Verification (read-only; expected 0 rows once the backfill is complete):
--   SELECT s.id, s.status FROM public.assignment_submissions s
--    WHERE s.status IN ('submitted','late','graded','returned')
--      AND NOT EXISTS (SELECT 1 FROM public.assignment_attempts t
--                       WHERE t.tenant_id = s.tenant_id AND t.assignment_id = s.assignment_id
--                         AND t.student_id = s.student_id);
--
-- REVERSE (manual, owner-run, only before contract step 5; removes backfilled rows only and
-- never a live journey row, because only backfilled rows carry the legacy-backfill key):
--   BEGIN;
--   DELETE FROM public.assignment_results r
--    USING public.assignment_attempts t
--    WHERE r.attempt_id = t.id AND r.tenant_id = t.tenant_id
--      AND t.idempotency_key LIKE 'legacy-backfill:%' AND r.intent_id = t.intent_id;
--   DELETE FROM public.assignment_lateness_facts f
--    USING public.assignment_attempts t
--    WHERE f.attempt_id = t.id AND f.tenant_id = t.tenant_id
--      AND t.idempotency_key LIKE 'legacy-backfill:%' AND f.fact_version = 1;
--   DELETE FROM public.assignment_attempts t WHERE t.idempotency_key LIKE 'legacy-backfill:%'
--      AND NOT EXISTS (SELECT 1 FROM public.assignment_results r WHERE r.attempt_id = t.id)
--      AND NOT EXISTS (SELECT 1 FROM public.assignment_lateness_facts f WHERE f.attempt_id = t.id);
--   DELETE FROM public.assignment_versions v WHERE v.created_by IS NOT NULL
--      AND v.resource_refs = '[]'::jsonb AND v.payload_hash = encode(sha256(convert_to(
--          'legacy-backfill-version:' || v.assignment_id::text, 'UTF8')), 'hex')
--      AND NOT EXISTS (SELECT 1 FROM public.assignment_publications p WHERE p.version_id = v.id)
--      AND NOT EXISTS (SELECT 1 FROM public.assignment_attempts t WHERE t.version_id = v.id);
--   DROP FUNCTION IF EXISTS public.lms_assignment_journey_backfill_all(integer);
--   DROP FUNCTION IF EXISTS public.lms_assignment_journey_backfill_batch(integer);
--   COMMIT;
BEGIN;

CREATE OR REPLACE FUNCTION public.lms_assignment_journey_backfill_batch(p_batch integer DEFAULT 500)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_batch integer := LEAST(GREATEST(COALESCE(p_batch, 500), 1), 500);
  v_versions integer := 0;
  v_attempts integer := 0;
  v_facts integer := 0;
  v_results integer := 0;
BEGIN
  -- (a) legacy version_no = 1 snapshot for in-scope assignments that have submitted work
  WITH batch AS (
    SELECT a.id, a.tenant_id, c.organization_id, a.class_id, a.title, a.instructions,
           a.max_score, a.due_date, a.created_by, a.created_at
      FROM public.lms_assignments a
      JOIN public.classes c ON c.id = a.class_id AND c.tenant_id = a.tenant_id
     WHERE a.class_id IS NOT NULL
       AND a.max_score IS NOT NULL AND a.max_score > 0
       AND EXISTS (SELECT 1 FROM public.assignment_submissions s
                    WHERE s.assignment_id = a.id AND s.tenant_id = a.tenant_id
                      AND s.status IN ('submitted', 'late', 'graded', 'returned'))
       AND NOT EXISTS (SELECT 1 FROM public.assignment_versions v
                        WHERE v.assignment_id = a.id AND v.tenant_id = a.tenant_id)
     ORDER BY a.id
     LIMIT v_batch
  )
  INSERT INTO public.assignment_versions (
    tenant_id, organization_id, assignment_id, class_id, version_no, title, instructions,
    max_score, due_at, resource_refs, payload_hash, created_by, created_at)
  SELECT b.tenant_id, b.organization_id, b.id, b.class_id, 1, b.title, b.instructions,
         b.max_score, b.due_date, '[]'::jsonb,
         encode(sha256(convert_to('legacy-backfill-version:' || b.id::text, 'UTF8')), 'hex'),
         b.created_by, b.created_at
    FROM batch b
  ON CONFLICT (assignment_id, version_no) DO NOTHING;
  GET DIAGNOSTICS v_versions = ROW_COUNT;

  -- (b) attempt_no = 1, COMMITTED, bound to the earliest version of the assignment
  WITH batch AS (
    SELECT s.id, s.tenant_id, s.assignment_id, s.student_id, s.submission_text,
           COALESCE(s.submitted_at, s.updated_at, s.created_at) AS receipt_at,
           c.organization_id, v.id AS version_id
      FROM public.assignment_submissions s
      JOIN public.lms_assignments a ON a.id = s.assignment_id AND a.tenant_id = s.tenant_id
      JOIN public.classes c ON c.id = a.class_id AND c.tenant_id = a.tenant_id
      JOIN LATERAL (
        SELECT v1.id FROM public.assignment_versions v1
         WHERE v1.assignment_id = a.id AND v1.tenant_id = a.tenant_id
           AND v1.organization_id = c.organization_id
         ORDER BY v1.version_no ASC
         LIMIT 1
      ) v ON true
     WHERE s.status IN ('submitted', 'late', 'graded', 'returned')
       AND NOT EXISTS (SELECT 1 FROM public.assignment_attempts t
                        WHERE t.tenant_id = s.tenant_id AND t.intent_id = s.id)
       AND NOT EXISTS (SELECT 1 FROM public.assignment_attempts t
                        WHERE t.assignment_id = s.assignment_id
                          AND t.student_id = s.student_id AND t.attempt_no = 1)
     ORDER BY s.id
     LIMIT v_batch
  )
  INSERT INTO public.assignment_attempts (
    tenant_id, organization_id, assignment_id, version_id, student_id, attempt_no, intent_id,
    idempotency_key, effect_digest, state, text_body, link_url, receipt_at)
  SELECT b.tenant_id, b.organization_id, b.assignment_id, b.version_id, b.student_id, 1, b.id,
         'legacy-backfill:' || b.id::text,
         encode(sha256(convert_to('legacy-backfill-attempt:' || b.id::text, 'UTF8')), 'hex'),
         'COMMITTED', b.submission_text, NULL, b.receipt_at
    FROM batch b
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_attempts = ROW_COUNT;

  -- (c) lateness fact v1 for backfilled attempts (facts only; no mark is changed)
  WITH zones AS (
    SELECT name FROM pg_catalog.pg_timezone_names
  ), batch AS (
    SELECT t.id AS attempt_id, t.tenant_id, t.organization_id, t.version_id, t.receipt_at,
           COALESCE((SELECT z.name FROM zones z WHERE z.name = tn.timezone), 'UTC') AS tz,
           (s.status = 'late' OR (v.due_at IS NOT NULL AND t.receipt_at > v.due_at)) AS is_late
      FROM public.assignment_attempts t
      JOIN public.assignment_submissions s ON s.id = t.intent_id AND s.tenant_id = t.tenant_id
      JOIN public.assignment_versions v
        ON v.id = t.version_id AND v.tenant_id = t.tenant_id
       AND v.organization_id = t.organization_id
      JOIN public.tenants tn ON tn.id = t.tenant_id
     WHERE t.idempotency_key LIKE 'legacy-backfill:%'
       AND NOT EXISTS (SELECT 1 FROM public.assignment_lateness_facts f
                        WHERE f.attempt_id = t.id AND f.tenant_id = t.tenant_id)
     ORDER BY t.id
     LIMIT v_batch
  )
  INSERT INTO public.assignment_lateness_facts (
    tenant_id, organization_id, attempt_id, fact_version, receipt_at, school_local_receipt,
    version_id, extension_version, classification, review_state)
  SELECT b.tenant_id, b.organization_id, b.attempt_id, 1, b.receipt_at,
         to_char(b.receipt_at AT TIME ZONE b.tz, 'YYYY-MM-DD"T"HH24:MI:SS') || ' ' || b.tz,
         b.version_id, NULL,
         CASE WHEN b.is_late THEN 'LATE' ELSE 'ON_TIME' END,
         CASE WHEN b.is_late THEN 'OPEN' ELSE 'NONE' END
    FROM batch b
  ON CONFLICT (attempt_id, fact_version) DO NOTHING;
  GET DIAGNOSTICS v_facts = ROW_COUNT;

  -- (d) result_version = 1 for graded/returned historic marks (exact decimal, unchanged)
  WITH batch AS (
    SELECT t.id AS attempt_id, t.tenant_id, t.organization_id, s.id AS submission_id,
           s.score, s.feedback, s.status,
           COALESCE(s.graded_by, a.created_by) AS decided_by,
           COALESCE(s.graded_at, s.updated_at) AS decided_at
      FROM public.assignment_attempts t
      JOIN public.assignment_submissions s ON s.id = t.intent_id AND s.tenant_id = t.tenant_id
      JOIN public.lms_assignments a ON a.id = s.assignment_id AND a.tenant_id = s.tenant_id
     WHERE t.idempotency_key LIKE 'legacy-backfill:%'
       AND s.status IN ('graded', 'returned')
       AND s.score IS NOT NULL AND s.score >= 0
       AND NOT EXISTS (SELECT 1 FROM public.assignment_results r
                        WHERE r.attempt_id = t.id AND r.tenant_id = t.tenant_id)
     ORDER BY t.id
     LIMIT v_batch
  )
  INSERT INTO public.assignment_results (
    tenant_id, organization_id, attempt_id, result_version, score, feedback, state,
    supersedes_id, decided_by, intent_id, effect_digest, delivery_state, delivery_updated_at,
    created_at)
  SELECT b.tenant_id, b.organization_id, b.attempt_id, 1, b.score, b.feedback,
         CASE WHEN b.status = 'returned' THEN 'RETURNED' ELSE 'PUBLISHED' END,
         NULL, b.decided_by, b.submission_id,
         encode(sha256(convert_to('legacy-backfill-result:' || b.submission_id::text, 'UTF8')), 'hex'),
         'DELIVERED', b.decided_at, b.decided_at
    FROM batch b
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_results = ROW_COUNT;

  RETURN v_versions + v_attempts + v_facts + v_results;
END;
$$;

-- Runs batches of 500 until a batch inserts nothing (bounded by p_max_batches).
CREATE OR REPLACE FUNCTION public.lms_assignment_journey_backfill_all(p_max_batches integer DEFAULT 100000)
RETURNS integer
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_total integer := 0;
  v_step integer;
  v_batches integer := 0;
BEGIN
  LOOP
    v_step := public.lms_assignment_journey_backfill_batch(500);
    v_total := v_total + v_step;
    v_batches := v_batches + 1;
    EXIT WHEN v_step = 0 OR v_batches >= p_max_batches;
  END LOOP;
  RETURN v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.lms_assignment_journey_backfill_batch(integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.lms_assignment_journey_backfill_all(integer) FROM PUBLIC, anon, authenticated;

SELECT public.lms_assignment_journey_backfill_all();

COMMIT;
