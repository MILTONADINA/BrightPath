-- US-07.2 / FR-002 (BP-HEALTH-ENCOUNTER-001): a clinical encounter keeps one
-- identity across correction and every correction is an attributable, append-only
-- version. Clinical content lives in the restricted version table; general
-- reads of clinic_visits never select it through this path.
BEGIN;

-- Each encounter row counts its committed versions; a correction must name the
-- version it was made against (optimistic base_version check in the service).
ALTER TABLE public.clinic_visits
  ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);

-- Composite key so a version can only reference an encounter of its own tenant.
CREATE UNIQUE INDEX IF NOT EXISTS clinic_visits_id_tenant_key
  ON public.clinic_visits (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.clinic_visit_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  visit_id         uuid NOT NULL,
  version_no       integer NOT NULL CHECK (version_no >= 1),
  base_version_no  integer CHECK (base_version_no IS NULL OR base_version_no >= 1),
  actor_id         uuid NOT NULL,
  reason           text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  content          jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinic_visit_versions_visit_tenant_fk
    FOREIGN KEY (visit_id, tenant_id)
    REFERENCES public.clinic_visits (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT clinic_visit_versions_visit_no_key UNIQUE (visit_id, version_no)
);

CREATE INDEX IF NOT EXISTS idx_clinic_visit_versions_scope
  ON public.clinic_visit_versions (tenant_id, organization_id, visit_id, version_no);

-- Versions are attributable history: they can be read and added, never edited
-- or deleted.
CREATE OR REPLACE FUNCTION public.clinic_visit_versions_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'clinic visit versions are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS clinic_visit_versions_immutable ON public.clinic_visit_versions;
CREATE TRIGGER clinic_visit_versions_immutable
  BEFORE UPDATE OR DELETE ON public.clinic_visit_versions
  FOR EACH ROW EXECUTE FUNCTION public.clinic_visit_versions_immutable();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer and predicates every query on tenant and school.
ALTER TABLE public.clinic_visit_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinic_visit_versions_deny_direct ON public.clinic_visit_versions;
CREATE POLICY clinic_visit_versions_deny_direct ON public.clinic_visit_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
