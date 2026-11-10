-- FR-001 / US-87.1 (BP-BLUEPRINT-0558-001): written, practical, oral,
-- competency and external examination modes are activated independently per
-- tenant. Each activation decision is an append-only, versioned record for ONE
-- mode; approving written never creates a row for another mode. A timetable
-- slot names its mode and is refused unless that mode's latest activation is
-- approved. Legacy timetable rows predate the mode concept and are the written
-- mode, so they receive the written default.

CREATE TABLE IF NOT EXISTS public.university_exam_mode_activations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  exam_mode text NOT NULL,
  activation_version integer NOT NULL,
  status text NOT NULL,
  authority_ref text NOT NULL,
  reason text NOT NULL,
  actor_user_id text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_mode_activations_mode_check
    CHECK (exam_mode IN ('written', 'practical', 'oral', 'competency', 'external')),
  CONSTRAINT university_exam_mode_activations_status_check
    CHECK (status IN ('approved', 'withdrawn')),
  CONSTRAINT university_exam_mode_activations_version_check
    CHECK (activation_version >= 1),
  CONSTRAINT university_exam_mode_activations_authority_bounded
    CHECK (char_length(authority_ref) BETWEEN 1 AND 200),
  CONSTRAINT university_exam_mode_activations_reason_bounded
    CHECK (char_length(reason) BETWEEN 1 AND 500)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mode_activations_version_key
  ON public.university_exam_mode_activations (tenant_id, exam_mode, activation_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_mode_activations_intent_key
  ON public.university_exam_mode_activations (tenant_id, intent_id);

ALTER TABLE public.university_exam_mode_activations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.university_exam_timetable
  ADD COLUMN IF NOT EXISTS exam_mode text NOT NULL DEFAULT 'written';

ALTER TABLE public.university_exam_timetable
  DROP CONSTRAINT IF EXISTS university_exam_timetable_exam_mode_check;
ALTER TABLE public.university_exam_timetable
  ADD CONSTRAINT university_exam_timetable_exam_mode_check
  CHECK (exam_mode IN ('written', 'practical', 'oral', 'competency', 'external'));
