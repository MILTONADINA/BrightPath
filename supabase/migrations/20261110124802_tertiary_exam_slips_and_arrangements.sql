-- FR-013 / US-87.7 (BP-BLUEPRINT-0569-001): exam admission slips derive from an
-- approved registration and never prove payment; a special-arrangements request
-- is a separate record that does not approve anything. Both tables are
-- append-only, tenant-scoped and keyed by intent_id for idempotent replay.

CREATE TABLE IF NOT EXISTS public.university_exam_slips (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  recipient_student_id uuid NOT NULL,
  issued_by text NOT NULL,
  intent_id uuid NOT NULL,
  local_time timestamp NOT NULL,
  clock_timezone varchar(100) NOT NULL,
  issued_instant timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_slips_intent_key
  ON public.university_exam_slips (tenant_id, intent_id);

CREATE INDEX IF NOT EXISTS university_exam_slips_registration_idx
  ON public.university_exam_slips (tenant_id, registration_id);

ALTER TABLE public.university_exam_slips ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.university_exam_arrangement_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  requested_by text NOT NULL,
  reason text NOT NULL,
  intent_id uuid NOT NULL,
  local_time timestamp NOT NULL,
  clock_timezone varchar(100) NOT NULL,
  requested_instant timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_arrangement_requests_intent_key
  ON public.university_exam_arrangement_requests (tenant_id, intent_id);

CREATE INDEX IF NOT EXISTS university_exam_arrangement_requests_registration_idx
  ON public.university_exam_arrangement_requests (tenant_id, registration_id);

ALTER TABLE public.university_exam_arrangement_requests ENABLE ROW LEVEL SECURITY;
