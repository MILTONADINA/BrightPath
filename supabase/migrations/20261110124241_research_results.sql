-- BPB-RESEARCH-SUPERVISION FR-016 / US-77.9 - immutable research result.
--
-- Expand-only. Adds:
--   research_results   immutable board result version with source-bound reasons.
--                      A correction is a superseding version (higher version),
--                      never an update. UNIQUE (tenant_id, project_id, version)
--                      and UNIQUE (tenant_id, intent_id) make a replay return the
--                      committed row.
--   research_capability_grants capability vocabulary widened to the graduate board
--                      capability research.result.issue (and the supervisor
--                      capability already served by the assignment path). The
--                      check is replaced, not the table. No grant is created here.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id on every table, with the
-- composite same-tenant school foreign key. RLS is enabled and anon/authenticated
-- are revoked; the backend (service_role) predicates tenant and school explicitly.

BEGIN;

ALTER TABLE public.research_capability_grants
  DROP CONSTRAINT research_capability_grants_capability_check;
ALTER TABLE public.research_capability_grants
  ADD CONSTRAINT research_capability_grants_capability_check
    CHECK (capability IN (
      'research.ethics.approve',
      'research.supervisor.assign',
      'research.result.issue'
    ));

CREATE TABLE public.research_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  outcome_label TEXT NOT NULL,
  reasons JSONB NOT NULL,
  award_projection TEXT NOT NULL,
  issued_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_results_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_results_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_results_version_check CHECK (version >= 1),
  CONSTRAINT research_results_outcome_check CHECK (btrim(outcome_label) <> ''),
  CONSTRAINT research_results_reasons_check
    CHECK (jsonb_typeof(reasons) = 'array' AND jsonb_array_length(reasons) > 0),
  CONSTRAINT research_results_award_check CHECK (award_projection IN (
    'consumed_and_prerequisites_complete',
    'rule_does_not_consume',
    'prerequisites_incomplete',
    'rule_not_configured'
  )),
  CONSTRAINT research_results_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_results_version_key UNIQUE (tenant_id, project_id, version),
  CONSTRAINT research_results_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.research_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_results FROM anon, authenticated;
CREATE POLICY research_results_deny_direct ON public.research_results
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
