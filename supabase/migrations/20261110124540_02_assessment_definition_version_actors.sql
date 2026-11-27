-- BPA-ACADEMIC-STRUCTURE (feature 02) FR-002 / US-02.2: responsible actors of an
-- assessment definition version. Spec: features/feature-02-academic-structure.md.
--
-- A definition version names one or more responsible actors. Each actor is checked by
-- the backend (live subject/cohort/period assignment in the same tenant and school leaf)
-- before any write, and the actor rows are written in the same transaction as the
-- version they belong to. Rows are append-only, like the versions themselves: a change
-- of actors is a new definition version with its own actor rows.
BEGIN;

-- Same-scope composite key on the parent so the child cannot point across a school or tenant.
ALTER TABLE public.assessment_definition_versions
  DROP CONSTRAINT IF EXISTS assessment_definition_versions_id_org_tenant_key;
ALTER TABLE public.assessment_definition_versions
  ADD CONSTRAINT assessment_definition_versions_id_org_tenant_key
  UNIQUE (id, organization_id, tenant_id);

CREATE TABLE IF NOT EXISTS public.assessment_definition_version_actors (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL,
  definition_version_id uuid NOT NULL,
  actor_id              uuid NOT NULL,
  -- Descriptive label only; it never grants authority (INV-AUTHZ-001).
  role_label            varchar(50) NOT NULL CHECK (btrim(role_label) <> ''),
  created_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assessment_definition_version_actors_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT assessment_definition_version_actors_version_fk
    FOREIGN KEY (definition_version_id, organization_id, tenant_id)
    REFERENCES public.assessment_definition_versions (id, organization_id, tenant_id)
    ON DELETE RESTRICT,
  CONSTRAINT assessment_definition_version_actors_version_actor_key
    UNIQUE (definition_version_id, actor_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_definition_version_actors_scope_actor
  ON public.assessment_definition_version_actors (tenant_id, organization_id, actor_id);

DROP TRIGGER IF EXISTS assessment_definition_version_actors_no_update ON public.assessment_definition_version_actors;
CREATE TRIGGER assessment_definition_version_actors_no_update
  BEFORE UPDATE OR DELETE ON public.assessment_definition_version_actors
  FOR EACH ROW EXECUTE FUNCTION public.reject_academic_version_mutation();

ALTER TABLE public.assessment_definition_version_actors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assessment_definition_version_actors_deny_direct ON public.assessment_definition_version_actors;
CREATE POLICY assessment_definition_version_actors_deny_direct ON public.assessment_definition_version_actors
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.assessment_definition_version_actors FROM anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.assessment_definition_version_actors TO service_role;

COMMIT;
