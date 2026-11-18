-- FR-012 (feature-92-tvet-placement): reasoned, versioned, idempotent placement
-- outcome records. One immutable row per decision: completed, incomplete,
-- suspended or terminated, with the actor, the reason, the evidence references,
-- the placement base version it was decided against and the operation id.
--
-- * intent_id is unique per placement: a retry returns the stored decision.
-- * (placement_id, base_version) is unique: two deciders on the same base
--   version cannot both record (one gets the stale-version conflict).
-- * `completed` is only written by the service after the approved schema's
--   own rule is met; no end date, timer or default grade writes this table.
-- * UPDATE and DELETE are blocked for every role: history is immutable, and
--   an appeal supersedes (FR-013), it never overwrites.

BEGIN;

CREATE TABLE IF NOT EXISTS public.placement_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  placement_id uuid NOT NULL REFERENCES public.industry_attachments(id) ON DELETE RESTRICT,
  outcome_kind varchar(16) NOT NULL
    CHECK (outcome_kind IN ('completed', 'incomplete', 'suspended', 'terminated')),
  base_version integer NOT NULL CHECK (base_version >= 1),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  evidence_refs jsonb NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(evidence_refs) = 'array'),
  schema_version integer NULL CHECK (schema_version IS NULL OR schema_version >= 1),
  rule_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  decided_by uuid NOT NULL,
  intent_id varchar(128) NOT NULL,
  supersedes uuid NULL REFERENCES public.placement_outcomes(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT placement_outcomes_intent_key UNIQUE (tenant_id, placement_id, intent_id),
  CONSTRAINT placement_outcomes_base_version_key UNIQUE (tenant_id, placement_id, base_version)
);

CREATE INDEX IF NOT EXISTS placement_outcomes_placement_idx
  ON public.placement_outcomes (tenant_id, placement_id, created_at DESC);

ALTER TABLE public.placement_outcomes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "placement_outcomes_select_tenant" ON public.placement_outcomes;
CREATE POLICY "placement_outcomes_select_tenant" ON public.placement_outcomes
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "placement_outcomes_insert_tenant" ON public.placement_outcomes;
CREATE POLICY "placement_outcomes_insert_tenant" ON public.placement_outcomes
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP TRIGGER IF EXISTS placement_outcomes_append_only ON public.placement_outcomes;
CREATE TRIGGER placement_outcomes_append_only
  BEFORE UPDATE OR DELETE ON public.placement_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.placement_assessment_rows_append_only();

COMMIT;
