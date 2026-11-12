-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-011, FR-013).
--
-- 1. recruitment_applications gains the applicant-rights states `corrected` and
--    `withdrawn`. A correction appends a version: the application row moves to the
--    new version and the prior version is kept in recruitment_application_versions,
--    so the original evidence is never lost. A withdrawal stops processing and is
--    dated; it deletes nothing (retention is the declared applicant-rights policy,
--    which has no default).
-- 2. recruitment_application_versions: append-only history of every SUPERSEDED
--    application version (no update, no delete), tenant- and school-scoped, with a composite
--    foreign key to its application.
-- 3. recruitment_application_intents accepts the correction and withdrawal
--    operations, so each is idempotent by intent_id and bound to a digest.

ALTER TABLE public.recruitment_applications
  ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz;

ALTER TABLE public.recruitment_applications
  DROP CONSTRAINT IF EXISTS recruitment_applications_status_check;
ALTER TABLE public.recruitment_applications
  ADD CONSTRAINT recruitment_applications_status_check
  CHECK (status IN ('submitted', 'corrected', 'withdrawn'));

ALTER TABLE public.recruitment_applications
  DROP CONSTRAINT IF EXISTS recruitment_applications_withdrawn_dated;
ALTER TABLE public.recruitment_applications
  ADD CONSTRAINT recruitment_applications_withdrawn_dated
  CHECK ((status = 'withdrawn') = (withdrawn_at IS NOT NULL));

ALTER TABLE public.recruitment_application_intents
  DROP CONSTRAINT IF EXISTS recruitment_application_intents_operation_check;
ALTER TABLE public.recruitment_application_intents
  ADD CONSTRAINT recruitment_application_intents_operation_check
  CHECK (operation IN ('application.submit', 'application.correct', 'application.withdraw'));

CREATE TABLE IF NOT EXISTS public.recruitment_application_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  fields jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'object'),
  superseded_by_user_id uuid NOT NULL,
  superseded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_application_versions_one_per_version UNIQUE (tenant_id, organization_id, application_id, version),
  CONSTRAINT recruitment_application_versions_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_application_versions_tenant
  ON public.recruitment_application_versions (tenant_id);

CREATE OR REPLACE FUNCTION public.recruitment_application_versions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'recruitment application versions are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS recruitment_application_versions_no_update ON public.recruitment_application_versions;
CREATE TRIGGER recruitment_application_versions_no_update
  BEFORE UPDATE OR DELETE ON public.recruitment_application_versions
  FOR EACH ROW EXECUTE FUNCTION public.recruitment_application_versions_append_only();

ALTER TABLE public.recruitment_application_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_application_versions_select_tenant" ON public.recruitment_application_versions;
CREATE POLICY "recruitment_application_versions_select_tenant" ON public.recruitment_application_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_application_versions_insert_tenant" ON public.recruitment_application_versions;
CREATE POLICY "recruitment_application_versions_insert_tenant" ON public.recruitment_application_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
