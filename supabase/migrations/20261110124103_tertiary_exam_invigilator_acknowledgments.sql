-- FR-011 / US-87.5 (BP-BLUEPRINT-0567-001): a replacement invigilator must hold
-- a recorded acknowledgment for the slot when the acknowledgment policy requires
-- one. The acknowledgment is an append-only record keyed by tenant, slot and
-- staff member; it is never edited or deleted. Absence of an acknowledgment
-- refuses the replacement and leaves the assignment history unchanged.

CREATE TABLE IF NOT EXISTS public.university_exam_invigilator_acknowledgments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  tertiary_exam_timetable_id uuid NOT NULL,
  staff_id uuid NOT NULL,
  acknowledged_by text NOT NULL,
  intent_id uuid NOT NULL,
  local_time timestamp NOT NULL,
  clock_timezone varchar(100) NOT NULL,
  acknowledged_instant timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilator_acknowledgments_slot_staff_key
  ON public.university_exam_invigilator_acknowledgments (tenant_id, tertiary_exam_timetable_id, staff_id);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_invigilator_acknowledgments_intent_key
  ON public.university_exam_invigilator_acknowledgments (tenant_id, intent_id);

ALTER TABLE public.university_exam_invigilator_acknowledgments ENABLE ROW LEVEL SECURITY;
