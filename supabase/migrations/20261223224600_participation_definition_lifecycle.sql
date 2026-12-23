-- Feature 63 FR-001/FR-002/FR-011; continuation answers A1-A4.
-- Only new objects. No existing definition, value, or policy is rewritten.
-- Forward recovery: the objects are new. To withdraw them, ship a later migration
-- that drops the tables participation_definition_publications and
-- participation_definition_drafts, then the function
-- participation_definition_history_guard().
-- Revert first: 20261223225200_participation_definition_scope_immutability.
-- Export the rows of both tables first if they must be kept: they are the only
-- record of who drafted and who approved a definition. Published definitions stay
-- in participation_indicator_definitions.
-- A wrong publication is corrected by publishing a higher version, never edited.
BEGIN;
CREATE TABLE public.participation_definition_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_by uuid NOT NULL,
  code text NOT NULL CHECK (btrim(code) <> ''),
  inputs text[] NOT NULL CHECK (array_position(inputs, NULL) IS NULL),
  window_days integer NOT NULL CHECK (window_days BETWEEN 1 AND 366),
  formula_ref text NOT NULL CHECK (btrim(formula_ref) <> ''),
  permitted_use text NOT NULL CHECK (btrim(permitted_use) <> ''),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  base_definition_id uuid,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  evidence_provenance text NOT NULL CHECK (btrim(evidence_provenance) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT participation_definition_drafts_scope UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT participation_definition_drafts_intent UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT participation_definition_drafts_leaf FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations(id, tenant_id),
  CONSTRAINT participation_definition_drafts_base FOREIGN KEY (base_definition_id, tenant_id)
    REFERENCES public.participation_indicator_definitions(id, tenant_id),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);
CREATE TABLE public.participation_definition_publications (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_by uuid NOT NULL,
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  evidence_provenance text NOT NULL CHECK (btrim(evidence_provenance) <> ''),
  CONSTRAINT participation_definition_publications_intent UNIQUE (tenant_id, organization_id, intent_id),
  CONSTRAINT participation_definition_publications_draft FOREIGN KEY (id, tenant_id, organization_id)
    REFERENCES public.participation_definition_drafts(id, tenant_id, organization_id),
  CONSTRAINT participation_definition_publications_definition FOREIGN KEY (id, tenant_id)
    REFERENCES public.participation_indicator_definitions(id, tenant_id),
  CHECK (approved_by <> created_by)
);
CREATE FUNCTION public.participation_definition_history_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'INDICATOR.DEFINITION.HISTORY_IMMUTABLE' USING ERRCODE = '55000';
END;
$$;
CREATE TRIGGER participation_definition_drafts_immutable
  BEFORE UPDATE OR DELETE OR TRUNCATE ON public.participation_definition_drafts
  FOR EACH STATEMENT EXECUTE FUNCTION public.participation_definition_history_guard();
CREATE TRIGGER participation_definition_publications_immutable
  BEFORE UPDATE OR DELETE OR TRUNCATE ON public.participation_definition_publications
  FOR EACH STATEMENT EXECUTE FUNCTION public.participation_definition_history_guard();
ALTER TABLE public.participation_definition_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participation_definition_publications ENABLE ROW LEVEL SECURITY;
CREATE POLICY participation_definition_drafts_deny_direct
  ON public.participation_definition_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY participation_definition_publications_deny_direct
  ON public.participation_definition_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.participation_definition_drafts, public.participation_definition_publications FROM anon, authenticated;
GRANT SELECT, INSERT ON public.participation_definition_drafts, public.participation_definition_publications TO service_role;
COMMIT;
