-- FR-010 (feature-92-tvet-placement): the approved placement assessment schema
-- per programme, as versioned append-only data. There is NO default schema:
-- until one is published for the programme, a placement assessment refuses with
-- PLACEMENT.SCHEMA.UNCONFIGURED. Components, scales, passing rules, weights and
-- the assessor roles each component requires (a second assessor exists only
-- when the schema lists a second role) are all data supplied by the institution
-- and accreditor; nothing here encodes a 0-100 score or a 50/50 weighting.

BEGIN;

CREATE TABLE IF NOT EXISTS public.placement_assessment_schemas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  program_id uuid NOT NULL REFERENCES public.programs(id) ON DELETE RESTRICT,
  schema_version integer NOT NULL CHECK (schema_version >= 1),
  accreditor_ref varchar(255) NOT NULL CHECK (char_length(accreditor_ref) >= 1),
  intent_id varchar(128) NOT NULL,
  published_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_assessment_schemas_version_key UNIQUE (tenant_id, program_id, schema_version),
  CONSTRAINT placement_assessment_schemas_intent_key UNIQUE (tenant_id, program_id, intent_id)
);

ALTER TABLE public.placement_assessment_schemas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_assessment_schemas_select_tenant" ON public.placement_assessment_schemas;
CREATE POLICY "placement_assessment_schemas_select_tenant" ON public.placement_assessment_schemas
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_assessment_schemas_insert_tenant" ON public.placement_assessment_schemas;
CREATE POLICY "placement_assessment_schemas_insert_tenant" ON public.placement_assessment_schemas
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.placement_assessment_schema_components (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  schema_id uuid NOT NULL REFERENCES public.placement_assessment_schemas(id) ON DELETE RESTRICT,
  component_key varchar(64) NOT NULL CHECK (char_length(component_key) >= 1),
  label varchar(255) NOT NULL,
  scale_kind varchar(16) NOT NULL CHECK (scale_kind IN ('categorical', 'numeric')),
  scale_values jsonb NULL,
  scale_min numeric(10, 2) NULL,
  scale_max numeric(10, 2) NULL,
  passing_values jsonb NULL,
  passing_min numeric(10, 2) NULL,
  weight_percent numeric(5, 2) NULL CHECK (weight_percent IS NULL OR (weight_percent >= 0 AND weight_percent <= 100)),
  required_roles jsonb NOT NULL
    CHECK (jsonb_typeof(required_roles) = 'array' AND jsonb_array_length(required_roles) >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_assessment_schema_components_key UNIQUE (tenant_id, schema_id, component_key),
  CONSTRAINT placement_assessment_schema_components_scale_check CHECK (
    (scale_kind = 'categorical'
      AND scale_values IS NOT NULL AND jsonb_typeof(scale_values) = 'array' AND jsonb_array_length(scale_values) >= 1
      AND scale_min IS NULL AND scale_max IS NULL AND passing_min IS NULL)
    OR
    (scale_kind = 'numeric'
      AND scale_min IS NOT NULL AND scale_max IS NOT NULL AND scale_min < scale_max
      AND scale_values IS NULL AND passing_values IS NULL
      AND (passing_min IS NULL OR (passing_min >= scale_min AND passing_min <= scale_max)))
  )
);

CREATE INDEX IF NOT EXISTS placement_assessment_schema_components_schema_idx
  ON public.placement_assessment_schema_components (tenant_id, schema_id);

ALTER TABLE public.placement_assessment_schema_components ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_assessment_schema_components_select_tenant" ON public.placement_assessment_schema_components;
CREATE POLICY "placement_assessment_schema_components_select_tenant" ON public.placement_assessment_schema_components
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_assessment_schema_components_insert_tenant" ON public.placement_assessment_schema_components;
CREATE POLICY "placement_assessment_schema_components_insert_tenant" ON public.placement_assessment_schema_components
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE OR REPLACE FUNCTION public.placement_assessment_rows_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS placement_assessment_schemas_append_only ON public.placement_assessment_schemas;
CREATE TRIGGER placement_assessment_schemas_append_only
  BEFORE UPDATE OR DELETE ON public.placement_assessment_schemas
  FOR EACH ROW EXECUTE FUNCTION public.placement_assessment_rows_append_only();

DROP TRIGGER IF EXISTS placement_assessment_schema_components_append_only ON public.placement_assessment_schema_components;
CREATE TRIGGER placement_assessment_schema_components_append_only
  BEFORE UPDATE OR DELETE ON public.placement_assessment_schema_components
  FOR EACH ROW EXECUTE FUNCTION public.placement_assessment_rows_append_only();

COMMIT;
