-- BP-BLUEPRINT-0512-001 (FR-018 / US-88.8).
-- Section allocation under an explicit, versioned programme policy.
-- tertiary_section_policies: learner choice vs administrator placement per programme,
--   versioned and without a default (LB-07); no row refuses allocation.
-- tertiary_offering_sections: the sections of a published offering with a bounded
--   capacity; allocated_count can never exceed capacity.
-- tertiary_section_allocations: one allocation per learner and offering (exact once),
--   idempotent by intent_id, carrying the policy version it was decided under.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_section_policies (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  programme_key      varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  version            integer NOT NULL CHECK (version >= 1),
  mode               varchar(32) NOT NULL CHECK (mode IN ('learner_choice', 'administrator_placement')),
  effective_from     date NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_section_policies_version_key UNIQUE (tenant_id, organization_id, programme_key, version)
);

CREATE TABLE IF NOT EXISTS public.tertiary_offering_sections (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id        uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  section_label      varchar(32) NOT NULL CHECK (btrim(section_label) <> ''),
  capacity           integer NOT NULL CHECK (capacity >= 0),
  allocated_count    integer NOT NULL DEFAULT 0 CHECK (allocated_count >= 0),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_offering_sections_label_key UNIQUE (tenant_id, offering_id, section_label),
  CONSTRAINT tertiary_offering_sections_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT tertiary_offering_sections_within_capacity CHECK (allocated_count <= capacity)
);

CREATE TABLE IF NOT EXISTS public.tertiary_section_allocations (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id        uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  section_id         uuid NOT NULL,
  student_id         uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  policy_version     integer NOT NULL CHECK (policy_version >= 1),
  placed_by          varchar(16) NOT NULL CHECK (placed_by IN ('learner', 'allocator')),
  intent_id          varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_section_allocations_section_fk FOREIGN KEY (section_id, tenant_id)
    REFERENCES public.tertiary_offering_sections (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_section_allocations_once_key UNIQUE (tenant_id, offering_id, student_id),
  CONSTRAINT tertiary_section_allocations_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_section_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_section_policies_deny_direct ON public.tertiary_section_policies;
CREATE POLICY tertiary_section_policies_deny_direct ON public.tertiary_section_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_offering_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_offering_sections_deny_direct ON public.tertiary_offering_sections;
CREATE POLICY tertiary_offering_sections_deny_direct ON public.tertiary_offering_sections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_section_allocations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_section_allocations_deny_direct ON public.tertiary_section_allocations;
CREATE POLICY tertiary_section_allocations_deny_direct ON public.tertiary_section_allocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
