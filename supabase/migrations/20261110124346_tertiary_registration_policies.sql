-- BP-BLUEPRINT-0505-001 (FR-003 / FR-004 / FR-005 / US-88.3).
-- tertiary_registration_policies: the versioned, per-school registration policy fixture.
-- load_limits names the school's actual load kinds and their bounds (credit, contact, practical,
-- placement, ...); it is an object of kind -> positive integer and has no default. Until a version
-- is configured the validated registration submit refuses with a coded error (LB-07).
BEGIN;

CREATE TABLE IF NOT EXISTS public.tertiary_registration_policies (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version            integer NOT NULL CHECK (version >= 1),
  load_limits        jsonb NOT NULL CHECK (jsonb_typeof(load_limits) = 'object'),
  effective_from     date NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_registration_policies_version_key UNIQUE (tenant_id, organization_id, version)
);

ALTER TABLE public.tertiary_registration_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_registration_policies_deny_direct ON public.tertiary_registration_policies;
CREATE POLICY tertiary_registration_policies_deny_direct ON public.tertiary_registration_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
