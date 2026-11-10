-- BP-ATTENDANCE-POLICY-001 (FR-011, FR-012; LB-07-ATTENDANCE).
-- (1) Draft creation and publication carry a client intent, so a retry returns the
--     same policy version instead of creating a second draft or re-publishing.
-- (2) attendance_policy_publish gains the publish intent and refuses a configured
--     correction window that is not a whole number of days in 0..365. The window is
--     school-supplied; a policy without one publishes, and corrections refuse with
--     ATTENDANCE_POLICY_NOT_CONFIGURED until it is configured (no default window).
-- The publish function body below is the 20261110120000 body plus those two changes.
BEGIN;

ALTER TABLE public.attendance_policy_versions
  ADD COLUMN IF NOT EXISTS draft_intent_id uuid,
  ADD COLUMN IF NOT EXISTS publish_intent_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_policy_draft_intent
  ON public.attendance_policy_versions (tenant_id, draft_intent_id)
  WHERE draft_intent_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_policy_publish_intent
  ON public.attendance_policy_versions (tenant_id, publish_intent_id)
  WHERE publish_intent_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.attendance_policy_publish(uuid, uuid, uuid, uuid);

CREATE OR REPLACE FUNCTION public.attendance_policy_publish(
  p_tenant_id uuid,
  p_organization_id uuid,
  p_version_id uuid,
  p_actor_id uuid,
  p_intent_id uuid
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_status text;
  v_config jsonb;
BEGIN
  SELECT status, configuration INTO v_status, v_config
    FROM public.attendance_policy_versions
   WHERE id = p_version_id
     AND tenant_id = p_tenant_id
     AND organization_id = p_organization_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'attendance.policy_not_found' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_status <> 'draft' THEN
    RAISE EXCEPTION 'attendance.policy_not_draft' USING ERRCODE = 'check_violation';
  END IF;
  IF v_config IS NULL
     OR jsonb_typeof(v_config -> 'sessions') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_config -> 'sessions') < 1
     OR jsonb_typeof(v_config -> 'statuses') IS DISTINCT FROM 'array'
     OR jsonb_array_length(v_config -> 'statuses') < 1 THEN
    RAISE EXCEPTION 'attendance.policy_not_configured' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'statuses') AS s(value)
     WHERE jsonb_typeof(s.value) <> 'string'
        OR (s.value #>> '{}') NOT IN ('PRESENT', 'ABSENT', 'EXCUSED')
  ) THEN
    RAISE EXCEPTION 'attendance.policy_status_invalid' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(v_config -> 'sessions') AS x(value)
     WHERE jsonb_typeof(x.value -> 'id') <> 'string'
        OR (x.value ->> 'id') !~ '^[a-z][a-z0-9_-]{0,63}$'
  ) THEN
    RAISE EXCEPTION 'attendance.policy_session_invalid' USING ERRCODE = 'check_violation';
  END IF;
  IF (SELECT count(DISTINCT x.value ->> 'id')
        FROM jsonb_array_elements(v_config -> 'sessions') AS x(value))
     <> jsonb_array_length(v_config -> 'sessions') THEN
    RAISE EXCEPTION 'attendance.policy_session_duplicate' USING ERRCODE = 'unique_violation';
  END IF;
  IF v_config -> 'correction_window_days' IS NOT NULL
     AND (jsonb_typeof(v_config -> 'correction_window_days') <> 'number'
          OR (v_config ->> 'correction_window_days') !~ '^[0-9]{1,3}$'
          OR (v_config ->> 'correction_window_days')::integer NOT BETWEEN 0 AND 365) THEN
    RAISE EXCEPTION 'attendance.policy_correction_window_invalid' USING ERRCODE = 'check_violation';
  END IF;

  UPDATE public.attendance_policy_versions
     SET status = 'superseded'
   WHERE tenant_id = p_tenant_id
     AND organization_id = p_organization_id
     AND status = 'published';

  UPDATE public.attendance_policy_versions
     SET status = 'published',
         published_by = p_actor_id,
         published_at = now(),
         publish_intent_id = p_intent_id
   WHERE id = p_version_id;
END;
$$;

COMMIT;
