-- FR-015: deterministic seat and invigilator plans. A proposal is a versioned,
-- immutable record of its inputs (input_digest); publication is an atomic
-- transaction that re-checks those inputs and writes exact seat reservations.
-- Invigilator items are proposals only and confer no invigilator authority.
BEGIN;

CREATE TABLE IF NOT EXISTS public.university_exam_seat_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  timetable_id uuid NOT NULL,
  plan_version integer NOT NULL,
  status text NOT NULL DEFAULT 'proposed',
  input_digest text NOT NULL,
  capacity integer NOT NULL,
  invigilators_required integer NOT NULL,
  intent_id uuid NOT NULL,
  proposed_by text NOT NULL,
  publish_intent_id uuid,
  published_by text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_seat_plans_timetable_fk
    FOREIGN KEY (timetable_id, tenant_id)
    REFERENCES public.university_exam_timetable (id, tenant_id),
  CONSTRAINT university_exam_seat_plans_status_known
    CHECK (status IN ('proposed', 'published', 'superseded')),
  CONSTRAINT university_exam_seat_plans_version_positive CHECK (plan_version >= 1),
  CONSTRAINT university_exam_seat_plans_capacity_positive CHECK (capacity >= 1),
  CONSTRAINT university_exam_seat_plans_invigilators_range
    CHECK (invigilators_required BETWEEN 1 AND 20),
  CONSTRAINT university_exam_seat_plans_published_shape
    CHECK (
      (status = 'published' AND published_at IS NOT NULL AND publish_intent_id IS NOT NULL)
      OR (status <> 'published')
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plans_version_key
  ON public.university_exam_seat_plans (tenant_id, timetable_id, plan_version);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plans_intent_key
  ON public.university_exam_seat_plans (tenant_id, intent_id);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plans_id_tenant_key
  ON public.university_exam_seat_plans (id, tenant_id);

-- At most one accepted (published) plan per slot; a racing second publication
-- fails here and is reported as a typed conflict.
CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plans_one_published_key
  ON public.university_exam_seat_plans (tenant_id, timetable_id)
  WHERE status = 'published';

CREATE TABLE IF NOT EXISTS public.university_exam_seat_plan_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  kind text NOT NULL,
  registration_id uuid,
  seat_number integer,
  staff_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT university_exam_seat_plan_items_plan_fk
    FOREIGN KEY (plan_id, tenant_id)
    REFERENCES public.university_exam_seat_plans (id, tenant_id),
  CONSTRAINT university_exam_seat_plan_items_registration_fk
    FOREIGN KEY (registration_id, tenant_id)
    REFERENCES public.university_exam_registrations (id, tenant_id),
  CONSTRAINT university_exam_seat_plan_items_kind_known
    CHECK (kind IN ('seat', 'invigilator')),
  CONSTRAINT university_exam_seat_plan_items_shape CHECK (
    (kind = 'seat' AND registration_id IS NOT NULL AND seat_number >= 1 AND staff_id IS NULL)
    OR (kind = 'invigilator' AND staff_id IS NOT NULL AND registration_id IS NULL AND seat_number IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plan_items_candidate_key
  ON public.university_exam_seat_plan_items (tenant_id, plan_id, registration_id)
  WHERE kind = 'seat';

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plan_items_seat_key
  ON public.university_exam_seat_plan_items (tenant_id, plan_id, seat_number)
  WHERE kind = 'seat';

CREATE UNIQUE INDEX IF NOT EXISTS university_exam_seat_plan_items_staff_key
  ON public.university_exam_seat_plan_items (tenant_id, plan_id, staff_id)
  WHERE kind = 'invigilator';

ALTER TABLE public.university_exam_seat_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_seat_plans_deny_direct ON public.university_exam_seat_plans;
CREATE POLICY university_exam_seat_plans_deny_direct ON public.university_exam_seat_plans
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_seat_plan_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_seat_plan_items_deny_direct ON public.university_exam_seat_plan_items;
CREATE POLICY university_exam_seat_plan_items_deny_direct ON public.university_exam_seat_plan_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
