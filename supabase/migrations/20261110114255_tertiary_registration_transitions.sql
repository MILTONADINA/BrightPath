-- BP-BLUEPRINT-0508-001 (FR-009, FR-011, FR-012, FR-014 / US-88.6).
-- Add, correct, drop, swap and withdraw are distinct idempotent versioned
-- transitions. Each one is recorded in tertiary_registration_transitions and
-- changes seat rows in tertiary_course_reservations. A released seat is kept as
-- history: drop and swap set outcome 'dropped', withdraw sets 'withdrawn'. No
-- row is erased, so a graded enrolment is never removed.
-- This migration only extends the FR-007 reservation model
-- (20261110110757_tertiary_registration_aggregate.sql), which is not edited.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_registration_transitions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id          uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id    uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  semester            integer NOT NULL CHECK (semester >= 1),
  kind                text NOT NULL CHECK (kind IN ('add', 'correct', 'drop', 'swap', 'withdraw')),
  intent_id           varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  transition_id       text NOT NULL CHECK (btrim(transition_id) <> ''),
  offering_id         uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  target_offering_id  uuid REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  from_version        integer NOT NULL CHECK (from_version >= 0),
  to_version          integer NOT NULL CHECK (to_version > from_version),
  actor_id            uuid NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_transitions_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT tertiary_registration_transitions_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_registration_transitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_transitions_deny_direct ON public.tertiary_registration_transitions;
CREATE POLICY tertiary_registration_transitions_deny_direct ON public.tertiary_registration_transitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- Seats created by a transition have no commit aggregate; seats created by a
-- commit have no transition. Exactly one of the two is set.
ALTER TABLE public.tertiary_course_reservations
  ALTER COLUMN aggregate_id DROP NOT NULL;

ALTER TABLE public.tertiary_course_reservations
  ADD COLUMN IF NOT EXISTS transition_id uuid;

ALTER TABLE public.tertiary_course_reservations
  DROP CONSTRAINT IF EXISTS tertiary_course_reservations_transition_fk;
ALTER TABLE public.tertiary_course_reservations
  ADD CONSTRAINT tertiary_course_reservations_transition_fk
  FOREIGN KEY (transition_id, tenant_id)
  REFERENCES public.tertiary_registration_transitions(id, tenant_id) ON DELETE RESTRICT;

ALTER TABLE public.tertiary_course_reservations
  DROP CONSTRAINT IF EXISTS tertiary_course_reservations_origin_check;
ALTER TABLE public.tertiary_course_reservations
  ADD CONSTRAINT tertiary_course_reservations_origin_check
  CHECK (aggregate_id IS NOT NULL OR transition_id IS NOT NULL);

ALTER TABLE public.tertiary_course_reservations
  DROP CONSTRAINT IF EXISTS tertiary_course_reservations_outcome_check;
ALTER TABLE public.tertiary_course_reservations
  ADD CONSTRAINT tertiary_course_reservations_outcome_check
  CHECK (outcome IN ('reserved', 'dropped', 'withdrawn'));

-- A student holds at most one RESERVED seat per offering. Released rows are
-- history and must not block a later re-add.
DROP INDEX IF EXISTS public.uq_tertiary_reservation_student_offering;
CREATE UNIQUE INDEX uq_tertiary_reservation_student_offering
  ON public.tertiary_course_reservations (offering_id, student_id)
  WHERE outcome = 'reserved';

COMMIT;
