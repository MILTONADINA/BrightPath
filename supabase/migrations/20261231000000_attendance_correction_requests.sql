-- BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 18-19).
-- Additive only: one table and its guard. A waiting request is not a mark: every
-- reader keeps the effective mark until an approval appends a version.
--
-- Restore path: forward recovery. Before any request exists, an owner-reviewed
-- additive migration may drop the table and the guard with no fact lost.
BEGIN;

CREATE TABLE IF NOT EXISTS public.attendance_correction_requests (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  attendance_record_id  uuid NOT NULL REFERENCES public.attendance_records(id) ON DELETE RESTRICT,
  student_id            uuid NOT NULL,
  intent_id             uuid NOT NULL,
  base_version_no       integer NOT NULL CHECK (base_version_no >= 1),
  base_status           text NOT NULL,
  status                text NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused', 'half_day')),
  reason                text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  requested_by          uuid NOT NULL,
  requested_at          timestamptz NOT NULL DEFAULT now(),
  state                 text NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'approved', 'rejected')),
  decided_by            uuid,
  decided_at            timestamptz,
  decision_intent_id    uuid,
  decision_reason       text CHECK (decision_reason IS NULL OR char_length(decision_reason) <= 500),
  CONSTRAINT attendance_correction_requests_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_correction_requests_two_people CHECK (decided_by IS DISTINCT FROM requested_by),
  CONSTRAINT attendance_correction_requests_decision CHECK (
    (state = 'pending') = (decided_by IS NULL AND decided_at IS NULL AND decision_intent_id IS NULL))
);

-- At most one waiting request per mark.
CREATE UNIQUE INDEX IF NOT EXISTS attendance_correction_requests_one_pending
  ON public.attendance_correction_requests (attendance_record_id, student_id)
  WHERE state = 'pending';

CREATE INDEX IF NOT EXISTS attendance_correction_requests_school_idx
  ON public.attendance_correction_requests (tenant_id, organization_id, state, requested_at, id);

ALTER TABLE public.attendance_correction_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS attendance_correction_requests_deny_direct ON public.attendance_correction_requests;
CREATE POLICY attendance_correction_requests_deny_direct ON public.attendance_correction_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- A request is decided once; what was asked never changes.
CREATE OR REPLACE FUNCTION public.bp_attendance_correction_request_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.state <> 'pending'
     OR (to_jsonb(NEW) - ARRAY['state', 'decided_by', 'decided_at', 'decision_intent_id', 'decision_reason'])
        IS DISTINCT FROM
        (to_jsonb(OLD) - ARRAY['state', 'decided_by', 'decided_at', 'decision_intent_id', 'decision_reason'])
  THEN
    RAISE EXCEPTION 'attendance.correction_request_immutable' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_attendance_correction_request_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS attendance_correction_requests_decide_once ON public.attendance_correction_requests;
CREATE TRIGGER attendance_correction_requests_decide_once
  BEFORE UPDATE ON public.attendance_correction_requests
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_correction_request_guard();

DROP TRIGGER IF EXISTS attendance_correction_requests_no_delete ON public.attendance_correction_requests;
CREATE TRIGGER attendance_correction_requests_no_delete
  BEFORE DELETE ON public.attendance_correction_requests
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_correction_requests_no_truncate ON public.attendance_correction_requests;
CREATE TRIGGER attendance_correction_requests_no_truncate
  BEFORE TRUNCATE ON public.attendance_correction_requests
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_append_only_guard();

COMMIT;
