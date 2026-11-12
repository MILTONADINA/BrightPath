-- FR-010 / US-87.5 (BP-BLUEPRINT-0566-001): seats are exact per-candidate
-- reservations for one published, venued timetable slot. An aggregate seat
-- count is only a projection. Uniqueness on (session, candidate) and on
-- (session, seat number) makes duplicate seating and over-seating impossible
-- even when two allocations race with matching counts. Reservations are
-- append-only; a seat is never reassigned in place.

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_timetable_id_tenant_key
  ON public.university_exam_timetable (id, tenant_id);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_registrations_id_tenant_key
  ON public.university_exam_registrations (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.university_exam_seat_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  timetable_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  seat_number integer NOT NULL,
  recorded_by text NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_seat_reservations_timetable_fk
    FOREIGN KEY (timetable_id, tenant_id)
    REFERENCES public.university_exam_timetable (id, tenant_id),
  CONSTRAINT university_exam_seat_reservations_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_seat_reservations_seat_positive
    CHECK (seat_number >= 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_reservations_candidate_key
  ON public.university_exam_seat_reservations (tenant_id, timetable_id, registration_id);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_reservations_seat_key
  ON public.university_exam_seat_reservations (tenant_id, timetable_id, seat_number);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_reservations_intent_key
  ON public.university_exam_seat_reservations (tenant_id, intent_id);

ALTER TABLE public.university_exam_seat_reservations ENABLE ROW LEVEL SECURITY;
