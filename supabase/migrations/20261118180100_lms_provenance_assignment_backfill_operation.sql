-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance.
-- 20261118180020 made lms_submission_receipts.operation_id NOT NULL with no
-- default, so the legacy journey backfill (20261110124534) must name its operation.
-- This re-creates lms_assignment_journey_backfill_batch unchanged except that the
-- receipt insert writes operation_id = 'lms.assignment.journey-backfill'.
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
  v_attempt_versions integer := 0;
  v_receipts integer := 0;
  v_facts integer := 0;
  v_results integer := 0;
BEGIN
  -- (a) legacy version_no = 1 snapshot for in-scope assignments that have submitted work
  WITH batch AS (
    SELECT a.id, a.tenant_id, a.organization_id, a.class_id, a.title, a.instructions,
           a.max_score, a.due_date, a.created_by, a.created_at
      FROM public.lms_assignments a
      JOIN public.classes c
        ON c.id = a.class_id AND c.tenant_id = a.tenant_id
       AND c.organization_id = a.organization_id
     WHERE a.anchor_kind = 'legacy'
       AND a.class_id IS NOT NULL
       AND a.organization_id IS NOT NULL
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

  -- (b) feature 65 attempt identity: attempt_no = 1, state 'submitted'. The school leaf is set
  -- by the lms_attempts_scope trigger from the assignment, never from this statement.
  WITH batch AS (
    SELECT s.id, s.tenant_id, s.assignment_id, s.student_id,
           COALESCE(s.submitted_at, s.updated_at, s.created_at) AS receipt_at,
           a.assignment_version, COALESCE(a.policy_version, 1) AS policy_version
      FROM public.assignment_submissions s
      JOIN public.lms_assignments a ON a.id = s.assignment_id AND a.tenant_id = s.tenant_id
      JOIN public.students st ON st.id = s.student_id AND st.tenant_id = s.tenant_id
     WHERE s.status IN ('submitted', 'late', 'graded', 'returned')
       AND a.anchor_kind = 'legacy'
       AND a.class_id IS NOT NULL
       AND a.organization_id IS NOT NULL
       AND a.max_score IS NOT NULL AND a.max_score > 0
       AND s.submission_text IS NOT NULL AND btrim(s.submission_text) <> ''
       AND st.profile_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.assignment_versions v
                    WHERE v.assignment_id = a.id AND v.tenant_id = a.tenant_id
                      AND v.organization_id = a.organization_id)
       AND NOT EXISTS (SELECT 1 FROM public.lms_assignment_attempts t
                        WHERE t.tenant_id = s.tenant_id AND t.intent_id = s.id)
       AND NOT EXISTS (SELECT 1 FROM public.lms_assignment_attempts t
                        WHERE t.tenant_id = s.tenant_id AND t.assignment_id = s.assignment_id
                          AND t.student_id = s.student_id AND t.attempt_no = 1)
     ORDER BY s.id
     LIMIT v_batch
  )
  INSERT INTO public.lms_assignment_attempts (
    tenant_id, assignment_id, student_id, attempt_no, intent_id, idempotency_key,
    assignment_version, base_version, policy_version, audience_version, state,
    current_version_no, created_at, updated_at)
  SELECT b.tenant_id, b.assignment_id, b.student_id, 1, b.id,
         'legacy-backfill:' || b.id::text,
         b.assignment_version, b.assignment_version, b.policy_version, 'legacy-backfill',
         'submitted', 1, b.receipt_at, b.receipt_at
    FROM batch b
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_attempts = ROW_COUNT;

  -- (c) the immutable submitted content version (text only; FR-007 carries no file URL)
  WITH batch AS (
    SELECT t.id AS attempt_id, t.tenant_id, t.assignment_id, s.id AS submission_id,
           s.submission_text, st.profile_id AS actor_id,
           COALESCE(s.submitted_at, s.updated_at, s.created_at) AS receipt_at
      FROM public.lms_assignment_attempts t
      JOIN public.assignment_submissions s ON s.id = t.intent_id AND s.tenant_id = t.tenant_id
      JOIN public.students st ON st.id = s.student_id AND st.tenant_id = s.tenant_id
     WHERE t.idempotency_key LIKE 'legacy-backfill:%'
       AND st.profile_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM public.lms_attempt_versions v
                        WHERE v.attempt_id = t.id AND v.tenant_id = t.tenant_id)
     ORDER BY t.id
     LIMIT v_batch
  )
  INSERT INTO public.lms_attempt_versions (
    tenant_id, assignment_id, attempt_id, version_no, state, payload_type, text_content,
    actor_id, intent_id, request_digest, created_at)
  SELECT b.tenant_id, b.assignment_id, b.attempt_id, 1, 'submitted', 'text', b.submission_text,
         b.actor_id, b.submission_id,
         encode(sha256(convert_to('legacy-backfill-attempt:' || b.submission_id::text, 'UTF8')), 'hex'),
         b.receipt_at
    FROM batch b
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_attempt_versions = ROW_COUNT;

  -- (d) the authoritative receipt, in the tenant's school time zone
  WITH zones AS (
    SELECT name FROM pg_catalog.pg_timezone_names
  ), batch AS (
    SELECT t.tenant_id, t.assignment_id, t.id AS attempt_id, v.id AS version_id,
           v.created_at AS received_at, t.policy_version, t.assignment_version,
           COALESCE((SELECT z.name FROM zones z WHERE z.name = tn.timezone), 'UTC') AS tz
      FROM public.lms_assignment_attempts t
      JOIN public.lms_attempt_versions v
        ON v.attempt_id = t.id AND v.tenant_id = t.tenant_id
       AND v.assignment_id = t.assignment_id AND v.version_no = 1
      JOIN public.tenants tn ON tn.id = t.tenant_id
     WHERE t.idempotency_key LIKE 'legacy-backfill:%'
       AND NOT EXISTS (SELECT 1 FROM public.lms_submission_receipts r
                        WHERE r.attempt_version_id = v.id)
     ORDER BY t.id
     LIMIT v_batch
  )
  INSERT INTO public.lms_submission_receipts (
    tenant_id, assignment_id, attempt_id, attempt_version_id, received_at, local_value,
    tz_name, tz_calendar_version, client_captured_at, policy_version, assignment_version,
    operation_id)
  SELECT b.tenant_id, b.assignment_id, b.attempt_id, b.version_id, b.received_at,
         b.received_at AT TIME ZONE b.tz, b.tz,
         'postgres-' || current_setting('server_version_num'), NULL,
         b.policy_version, b.assignment_version, 'lms.assignment.journey-backfill'
    FROM batch b
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_receipts = ROW_COUNT;

  -- (e) journey review fact v1 for backfilled attempts (facts only; no mark is changed)
  WITH zones AS (
    SELECT name FROM pg_catalog.pg_timezone_names
  ), batch AS (
    SELECT t.id AS attempt_id, t.tenant_id, t.organization_id, r.received_at AS receipt_at,
           v.id AS version_id,
           COALESCE((SELECT z.name FROM zones z WHERE z.name = tn.timezone), 'UTC') AS tz,
           (s.status = 'late' OR (v.due_at IS NOT NULL AND r.received_at > v.due_at)) AS is_late
      FROM public.lms_assignment_attempts t
      JOIN public.assignment_submissions s ON s.id = t.intent_id AND s.tenant_id = t.tenant_id
      JOIN public.lms_submission_receipts r
        ON r.attempt_id = t.id AND r.tenant_id = t.tenant_id AND r.assignment_id = t.assignment_id
      JOIN LATERAL (
        SELECT v1.id, v1.due_at FROM public.assignment_versions v1
         WHERE v1.assignment_id = t.assignment_id AND v1.tenant_id = t.tenant_id
           AND v1.organization_id = t.organization_id
         ORDER BY v1.version_no ASC
         LIMIT 1
      ) v ON true
      JOIN public.tenants tn ON tn.id = t.tenant_id
     WHERE t.idempotency_key LIKE 'legacy-backfill:%'
       AND t.organization_id IS NOT NULL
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

  -- (f) result_version = 1 for graded/returned historic marks (exact decimal, unchanged)
  WITH batch AS (
    SELECT t.id AS attempt_id, t.tenant_id, t.organization_id, s.id AS submission_id,
           s.score, s.feedback, s.status,
           COALESCE(s.graded_by, a.created_by) AS decided_by,
           COALESCE(s.graded_at, s.updated_at) AS decided_at
      FROM public.lms_assignment_attempts t
      JOIN public.assignment_submissions s ON s.id = t.intent_id AND s.tenant_id = t.tenant_id
      JOIN public.lms_assignments a ON a.id = s.assignment_id AND a.tenant_id = s.tenant_id
     WHERE t.idempotency_key LIKE 'legacy-backfill:%'
       AND t.organization_id IS NOT NULL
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

  RETURN v_versions + v_attempts + v_attempt_versions + v_receipts + v_facts + v_results;
END;
$$;


REVOKE ALL ON FUNCTION public.lms_assignment_journey_backfill_batch(integer) FROM PUBLIC, anon, authenticated;

COMMIT;
