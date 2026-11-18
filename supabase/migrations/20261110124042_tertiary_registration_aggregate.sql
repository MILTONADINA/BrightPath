-- BP-BLUEPRINT-0507-001 (FR-007) / CTO decision 2026-11-10 (leaf scope).
-- A registration commit is one idempotent, versioned aggregate. Seats are
-- reserved per offering in reservation rows; course_offerings.current_enrollment
-- stays a checked projection and is never an authorisation input.
-- course_offerings gains the leaf school scope (nullable for existing rows; the
-- registration path refuses NULL with a coded error, so existing rows fail closed).
BEGIN;

ALTER TABLE public.course_offerings
  ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS idx_course_offerings_tenant_organization
  ON public.course_offerings (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.tertiary_registration_aggregates (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  academic_year_id uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE RESTRICT,
  semester        integer NOT NULL CHECK (semester >= 1),
  intent_id       varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  base_version    integer NOT NULL CHECK (base_version >= 0),
  status          text NOT NULL DEFAULT 'committed' CHECK (status IN ('committed')),
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_aggregates_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT tertiary_registration_aggregates_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.tertiary_course_reservations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  aggregate_id    uuid NOT NULL,
  offering_id     uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  outcome         text NOT NULL DEFAULT 'reserved' CHECK (outcome IN ('reserved')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_course_reservations_aggregate_fk
    FOREIGN KEY (aggregate_id, tenant_id)
    REFERENCES public.tertiary_registration_aggregates(id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT tertiary_course_reservations_aggregate_offering_key UNIQUE (aggregate_id, offering_id)
);

-- A student holds at most one reserved seat per offering across aggregates.
CREATE UNIQUE INDEX IF NOT EXISTS uq_tertiary_reservation_student_offering
  ON public.tertiary_course_reservations (offering_id, student_id);

CREATE INDEX IF NOT EXISTS idx_tertiary_reservation_offering
  ON public.tertiary_course_reservations (tenant_id, offering_id);

ALTER TABLE public.tertiary_registration_aggregates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_course_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_aggregates_deny_direct ON public.tertiary_registration_aggregates;
CREATE POLICY tertiary_registration_aggregates_deny_direct ON public.tertiary_registration_aggregates
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS tertiary_course_reservations_deny_direct ON public.tertiary_course_reservations;
CREATE POLICY tertiary_course_reservations_deny_direct ON public.tertiary_course_reservations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
