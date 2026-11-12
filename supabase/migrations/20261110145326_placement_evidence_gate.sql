-- feature-92 FR-001/FR-002: placement requirement and site/plan evidence gate.
--
-- * placement_requirements: the versioned, published requirement record for a
--   programme/accreditor version. There is NO default: a programme with no
--   published record for a version creates no placement requirement at all.
-- * placement_evidence_records: append-only evidence per subject (site or plan)
--   and evidence class. Current evidence is the highest version per class whose
--   validity window covers the server time. Expiry is data (valid_until), never
--   a site flag such as is_active.
-- * industry_attachments gains site_partner_id (the site a placement uses) and
--   requirement_version (the exact requirement version bound at proposal time).

BEGIN;

ALTER TABLE public.industry_attachments
  ADD COLUMN IF NOT EXISTS site_partner_id uuid NULL
    REFERENCES public.industry_partners(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS requirement_version integer NULL;

CREATE TABLE IF NOT EXISTS public.placement_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE RESTRICT,
  requirement_version integer NOT NULL CHECK (requirement_version >= 1),
  placement_required boolean NOT NULL,
  created_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_requirements_version_key
    UNIQUE (tenant_id, program_id, requirement_version)
);

ALTER TABLE public.placement_requirements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_requirements_select_tenant" ON public.placement_requirements;
CREATE POLICY "placement_requirements_select_tenant" ON public.placement_requirements
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_requirements_insert_tenant" ON public.placement_requirements;
CREATE POLICY "placement_requirements_insert_tenant" ON public.placement_requirements
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.placement_evidence_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NULL,
  subject_kind varchar(8) NOT NULL CHECK (subject_kind IN ('site', 'plan')),
  subject_id uuid NOT NULL,
  evidence_class varchar(40) NOT NULL CHECK (evidence_class IN (
    'lawful_work_status',
    'safeguarding',
    'health_and_safety',
    'insurance',
    'accessibility',
    'effective_supervision',
    'data_ip_confidentiality',
    'complaints_and_emergency_contacts',
    'conflict_exploitation_controls'
  )),
  version integer NOT NULL CHECK (version >= 1),
  owner_user_id uuid NULL,
  owner_role varchar(64) NULL,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz NOT NULL,
  digest varchar(128) NOT NULL,
  recorded_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_evidence_owner_present
    CHECK (owner_user_id IS NOT NULL OR owner_role IS NOT NULL),
  CONSTRAINT placement_evidence_window CHECK (valid_until > valid_from),
  CONSTRAINT placement_evidence_version_key
    UNIQUE (tenant_id, subject_kind, subject_id, evidence_class, version)
);

ALTER TABLE public.placement_evidence_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_evidence_select_tenant" ON public.placement_evidence_records;
CREATE POLICY "placement_evidence_select_tenant" ON public.placement_evidence_records
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_evidence_insert_tenant" ON public.placement_evidence_records;
CREATE POLICY "placement_evidence_insert_tenant" ON public.placement_evidence_records
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- Append-only: a superseded evidence version is kept, never rewritten. The
-- trigger also stops service_role (which bypasses RLS) from editing history.
CREATE OR REPLACE FUNCTION public.placement_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_evidence_append_only ON public.placement_evidence_records;
CREATE TRIGGER placement_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.placement_evidence_records
  FOR EACH ROW EXECUTE FUNCTION public.placement_append_only_guard();

DROP TRIGGER IF EXISTS placement_requirements_append_only ON public.placement_requirements;
CREATE TRIGGER placement_requirements_append_only
  BEFORE UPDATE OR DELETE ON public.placement_requirements
  FOR EACH ROW EXECUTE FUNCTION public.placement_append_only_guard();

COMMIT;
