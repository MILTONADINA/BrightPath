-- BP-BLUEPRINT-0464-001 (feature 94, FR-001/FR-002/FR-003, US-94.1).
-- Durable, append-only record of one workflow-outcome admission evaluation: the
-- declaration (or published contract entry) a school reviewer submitted, the verdict
-- against the approved atomic rows, each unapproved element named, and the fail-closed
-- reachability. A refusal or an admission is specification only: `reachable` can never
-- be true here and no profile enables an outcome (BP-RELEASE-AC-001).
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_workflow_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'workflow.outcome_admission_append_only'
    USING ERRCODE = 'check_violation';
END;
$$;

CREATE TABLE IF NOT EXISTS public.workflow_outcome_admissions (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  intent_id              uuid NOT NULL,
  request_digest         text NOT NULL CHECK (request_digest ~ '^sha256:[0-9a-f]{64}$'),
  subject_kind           text NOT NULL CHECK (subject_kind IN ('declaration', 'contract_entry')),
  declaration_id         text NOT NULL CHECK (btrim(declaration_id) <> '' AND char_length(declaration_id) <= 120),
  owning_requirement_id  text CHECK (owning_requirement_id IS NULL OR (btrim(owning_requirement_id) <> '' AND char_length(owning_requirement_id) <= 120)),
  verdict                text NOT NULL CHECK (verdict IN ('admitted_spec_only', 'refused')),
  missing_owning_row     boolean NOT NULL,
  unapproved_elements    jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(unapproved_elements) = 'array'),
  -- No outcome is reachable from a declaration alone; the signed decision is absent.
  reachable              boolean NOT NULL DEFAULT false CHECK (reachable = false),
  reachability_reason    text NOT NULL CHECK (reachability_reason IN (
    'declaration_refused', 'release_authority_unavailable', 'no_profile_enables_outcome')),
  contract_version       text NOT NULL CHECK (btrim(contract_version) <> ''),
  contract_digest        text NOT NULL CHECK (contract_digest ~ '^sha256:[0-9a-f]{64}$'),
  evaluated_by           uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  -- A refusal names its gap: an unapproved element or the missing owning row.
  CONSTRAINT workflow_outcome_admissions_refusal_named CHECK (
    verdict = 'admitted_spec_only'
    OR missing_owning_row
    OR jsonb_array_length(unapproved_elements) > 0
  ),
  -- An admitted outcome has an owning row and no unapproved element.
  CONSTRAINT workflow_outcome_admissions_admitted_complete CHECK (
    verdict = 'refused'
    OR (NOT missing_owning_row AND owning_requirement_id IS NOT NULL
        AND jsonb_array_length(unapproved_elements) = 0)
  ),
  CONSTRAINT workflow_outcome_admissions_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT workflow_outcome_admissions_intent_key UNIQUE (tenant_id, organization_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_workflow_outcome_admissions_scope_created
  ON public.workflow_outcome_admissions (tenant_id, organization_id, created_at DESC, id DESC);

ALTER TABLE public.workflow_outcome_admissions ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS workflow_outcome_admissions_append_only ON public.workflow_outcome_admissions;
CREATE TRIGGER workflow_outcome_admissions_append_only
  BEFORE UPDATE OR DELETE ON public.workflow_outcome_admissions
  FOR EACH ROW EXECUTE FUNCTION public.bp_workflow_append_only_guard();

DROP TRIGGER IF EXISTS workflow_outcome_admissions_no_truncate ON public.workflow_outcome_admissions;
CREATE TRIGGER workflow_outcome_admissions_no_truncate
  BEFORE TRUNCATE ON public.workflow_outcome_admissions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_workflow_append_only_guard();

-- Direct client access is denied; NestJS (service_role) is the only writer.
DROP POLICY IF EXISTS workflow_outcome_admissions_deny_direct ON public.workflow_outcome_admissions;
CREATE POLICY workflow_outcome_admissions_deny_direct ON public.workflow_outcome_admissions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
