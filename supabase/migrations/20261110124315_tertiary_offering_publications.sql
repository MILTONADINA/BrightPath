-- BP-BLUEPRINT-0510-001 / BP-BLUEPRINT-0511-001 (FR-016, FR-017 / US-88.8).
-- Offering publication, its lecturer sources and the versioned workload rule.
-- tertiary_offering_publications: one immutable row per published offering that
--   binds the exact catalogue, programme and period versions and keeps the four
--   capacity limits (physical, instructional, safety, approved override) apart.
-- tertiary_lecturer_qualifications / tertiary_delivery_providers: the school's
--   qualification and admitted-provider registers. An empty register refuses; no
--   lecturer or provider is assumed qualified or admitted.
-- tertiary_workload_rule_versions: effective-dated, versioned workload policy with
--   no default (LB-07); until a version is configured the operation refuses.
-- tertiary_lecturer_assignments: current and ended lecturer assignments; ending an
--   assignment sets ended_at and never rewrites the row's historical workload.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_offering_publications (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id             uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  offering_id                 uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  catalogue_publication_version integer NOT NULL CHECK (catalogue_publication_version >= 1),
  programme_key               varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  programme_version           integer NOT NULL CHECK (programme_version >= 1),
  period_key                  varchar(64) NOT NULL CHECK (btrim(period_key) <> ''),
  period_version              integer NOT NULL CHECK (period_version >= 1),
  delivery_provider           varchar(64) NOT NULL CHECK (btrim(delivery_provider) <> ''),
  category                    varchar(64) NOT NULL CHECK (btrim(category) <> ''),
  physical_capacity           integer NOT NULL CHECK (physical_capacity >= 0),
  instructional_capacity      integer NOT NULL CHECK (instructional_capacity >= 0),
  safety_capacity             integer NOT NULL CHECK (safety_capacity >= 0),
  capacity_override           integer CHECK (capacity_override IS NULL OR capacity_override >= 0),
  effective_capacity          integer NOT NULL CHECK (effective_capacity >= 0),
  intent_id                   varchar(128) NOT NULL CHECK (btrim(intent_id) <> ''),
  actor_id                    uuid NOT NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_offering_publications_offering_key UNIQUE (tenant_id, offering_id),
  CONSTRAINT tertiary_offering_publications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_offering_publications_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT tertiary_offering_publications_capacity_safe CHECK (effective_capacity <= LEAST(physical_capacity, safety_capacity))
);

CREATE TABLE IF NOT EXISTS public.tertiary_lecturer_qualifications (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id           uuid NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  programme_key      varchar(64) NOT NULL CHECK (btrim(programme_key) <> ''),
  effective_from     date NOT NULL,
  effective_to       date,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_lecturer_qualifications_interval CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT tertiary_lecturer_qualifications_key UNIQUE (tenant_id, organization_id, staff_id, programme_key, effective_from)
);

CREATE TABLE IF NOT EXISTS public.tertiary_delivery_providers (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  provider_code      varchar(64) NOT NULL CHECK (btrim(provider_code) <> ''),
  admitted_from      date NOT NULL,
  revoked_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_delivery_providers_key UNIQUE (tenant_id, organization_id, provider_code)
);

CREATE TABLE IF NOT EXISTS public.tertiary_workload_rule_versions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version            integer NOT NULL CHECK (version >= 1),
  max_courses        integer NOT NULL CHECK (max_courses >= 1),
  max_credit_hundredths integer NOT NULL CHECK (max_credit_hundredths >= 1),
  effective_from     date NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_workload_rule_versions_key UNIQUE (tenant_id, organization_id, version)
);

CREATE TABLE IF NOT EXISTS public.tertiary_lecturer_assignments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id           uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  offering_id        uuid NOT NULL REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  credit_hundredths  integer NOT NULL CHECK (credit_hundredths >= 0),
  contact_hundredths integer NOT NULL CHECK (contact_hundredths >= 0),
  rule_version       integer NOT NULL CHECK (rule_version >= 1),
  override_rule_version integer CHECK (override_rule_version IS NULL OR override_rule_version >= 1),
  publication_id     uuid,
  intent_id          varchar(128) CHECK (intent_id IS NULL OR btrim(intent_id) <> ''),
  actor_id           uuid NOT NULL,
  started_at         timestamptz NOT NULL DEFAULT now(),
  ended_at           timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_lecturer_assignments_publication_fk FOREIGN KEY (publication_id, tenant_id)
    REFERENCES public.tertiary_offering_publications (id, tenant_id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX IF NOT EXISTS tertiary_lecturer_assignments_intent_key
  ON public.tertiary_lecturer_assignments (tenant_id, intent_id) WHERE intent_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS tertiary_lecturer_assignments_active_key
  ON public.tertiary_lecturer_assignments (tenant_id, staff_id, offering_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_tertiary_lecturer_assignments_staff
  ON public.tertiary_lecturer_assignments (tenant_id, organization_id, staff_id);

ALTER TABLE public.tertiary_offering_publications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_offering_publications_deny_direct ON public.tertiary_offering_publications;
CREATE POLICY tertiary_offering_publications_deny_direct ON public.tertiary_offering_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_lecturer_qualifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_lecturer_qualifications_deny_direct ON public.tertiary_lecturer_qualifications;
CREATE POLICY tertiary_lecturer_qualifications_deny_direct ON public.tertiary_lecturer_qualifications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_delivery_providers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_delivery_providers_deny_direct ON public.tertiary_delivery_providers;
CREATE POLICY tertiary_delivery_providers_deny_direct ON public.tertiary_delivery_providers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_workload_rule_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_workload_rule_versions_deny_direct ON public.tertiary_workload_rule_versions;
CREATE POLICY tertiary_workload_rule_versions_deny_direct ON public.tertiary_workload_rule_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.tertiary_lecturer_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_lecturer_assignments_deny_direct ON public.tertiary_lecturer_assignments;
CREATE POLICY tertiary_lecturer_assignments_deny_direct ON public.tertiary_lecturer_assignments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
