-- FR-011 (feature-92-tvet-placement): immutable component outcomes recorded by
-- independently authorized assessors against the approved schema version.
--
-- * One outcome per (placement, schema, component, role): outcomes are never
--   edited; a reassessment happens under a new schema version.
-- * One outcome per (placement, schema, component, assessor): the same person
--   cannot fill two assessor roles of one component (independence).
-- * No score column and no weight: an outcome is a label or decimal in the
--   schema's own vocabulary, and nothing here averages anything.

BEGIN;

CREATE TABLE IF NOT EXISTS public.placement_assessment_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  schema_id uuid NOT NULL REFERENCES public.placement_assessment_schemas(id) ON DELETE RESTRICT,
  schema_version integer NOT NULL CHECK (schema_version >= 1),
  component_key varchar(64) NOT NULL,
  role varchar(64) NOT NULL,
  assessor_id uuid NOT NULL,
  outcome varchar(64) NOT NULL CHECK (char_length(outcome) >= 1),
  intent_id varchar(128) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_assessment_components_role_key UNIQUE (tenant_id, placement_id, schema_id, component_key, role),
  CONSTRAINT placement_assessment_components_assessor_key UNIQUE (tenant_id, placement_id, schema_id, component_key, assessor_id),
  CONSTRAINT placement_assessment_components_intent_key UNIQUE (tenant_id, placement_id, intent_id, component_key)
);

CREATE INDEX IF NOT EXISTS placement_assessment_components_placement_idx
  ON public.placement_assessment_components (tenant_id, placement_id);

ALTER TABLE public.placement_assessment_components ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_assessment_components_select_tenant" ON public.placement_assessment_components;
CREATE POLICY "placement_assessment_components_select_tenant" ON public.placement_assessment_components
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_assessment_components_insert_tenant" ON public.placement_assessment_components;
CREATE POLICY "placement_assessment_components_insert_tenant" ON public.placement_assessment_components
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP TRIGGER IF EXISTS placement_assessment_components_append_only ON public.placement_assessment_components;
CREATE TRIGGER placement_assessment_components_append_only
  BEFORE UPDATE OR DELETE ON public.placement_assessment_components
  FOR EACH ROW EXECUTE FUNCTION public.placement_assessment_rows_append_only();

COMMIT;
