-- FR-020 (BP-BLUEPRINT-0575-001): the sitting-attendance report needs a source.
-- This feature records its own per-candidate sitting attendance: one row per
-- candidate and published slot, bound to an exact seat reservation. A row is
-- never updated or deleted; a wrong mark is a refused replay, not an overwrite.
BEGIN;

CREATE TABLE IF NOT EXISTS public.university_exam_sitting_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  timetable_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  attendance_status text NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_sitting_attendance_timetable_fk
    FOREIGN KEY (timetable_id, tenant_id)
    REFERENCES public.university_exam_timetable (id, tenant_id),
  CONSTRAINT university_exam_sitting_attendance_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_sitting_attendance_status_known
    CHECK (attendance_status IN ('present', 'absent', 'late'))
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_sitting_attendance_candidate_key
  ON public.university_exam_sitting_attendance (tenant_id, timetable_id, registration_id);
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_sitting_attendance_intent_key
  ON public.university_exam_sitting_attendance (tenant_id, intent_id);

CREATE OR REPLACE FUNCTION public.university_exam_sitting_attendance_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'university_exam_sitting_attendance is append-only'
    USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS university_exam_sitting_attendance_no_change
  ON public.university_exam_sitting_attendance;
CREATE TRIGGER university_exam_sitting_attendance_no_change
  BEFORE UPDATE OR DELETE ON public.university_exam_sitting_attendance
  FOR EACH ROW EXECUTE FUNCTION public.university_exam_sitting_attendance_append_only();

ALTER TABLE public.university_exam_sitting_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_sitting_attendance_deny_direct ON public.university_exam_sitting_attendance;
CREATE POLICY university_exam_sitting_attendance_deny_direct ON public.university_exam_sitting_attendance
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
