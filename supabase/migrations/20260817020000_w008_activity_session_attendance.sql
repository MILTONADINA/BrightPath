-- W008: keep lifecycle state independent from outcomes and persist the
-- student-level attendance snapshot promised by the API contract.
ALTER TABLE public.activity_sessions
  ADD COLUMN IF NOT EXISTS status varchar(50) NOT NULL DEFAULT 'scheduled',
  ADD COLUMN IF NOT EXISTS cancellation_reason text,
  ADD COLUMN IF NOT EXISTS attendance_present_count integer,
  ADD COLUMN IF NOT EXISTS attendance_total_count integer;

UPDATE public.activity_sessions
SET status = CASE
  WHEN outcome LIKE 'CANCELLED:%' THEN 'cancelled'
  WHEN lower(outcome) IN ('scheduled', 'completed', 'cancelled') THEN lower(outcome)
  ELSE 'scheduled'
END,
cancellation_reason = CASE
  WHEN outcome LIKE 'CANCELLED:%' THEN nullif(btrim(substring(outcome FROM 11)), '')
  ELSE cancellation_reason
END
WHERE status = 'scheduled';

ALTER TABLE public.activity_sessions
  ADD CONSTRAINT activity_sessions_status_check
  CHECK (status IN ('scheduled', 'completed', 'cancelled'));

CREATE TABLE IF NOT EXISTS public.activity_session_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.activity_sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  present boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT activity_session_attendance_session_student_key
    UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_activity_session_attendance_tenant_session
  ON public.activity_session_attendance (tenant_id, session_id);
CREATE INDEX IF NOT EXISTS idx_activity_session_attendance_tenant_student
  ON public.activity_session_attendance (tenant_id, student_id);

ALTER TABLE public.activity_session_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS activity_session_attendance_tenant_isolation
  ON public.activity_session_attendance;
CREATE POLICY activity_session_attendance_tenant_isolation
  ON public.activity_session_attendance
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

REVOKE ALL ON TABLE public.activity_session_attendance FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.activity_session_attendance TO service_role;
