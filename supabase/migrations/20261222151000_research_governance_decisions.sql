-- A2/A3: reasoned independent school-named decisions, never rewritten grants.
-- Forward recovery: withdraw the research decision routes. The decisions are
-- history and stay.
BEGIN;
CREATE TABLE public.research_governance_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  subject_user_id uuid NOT NULL REFERENCES auth.users(id),
  actor_id uuid NOT NULL REFERENCES auth.users(id),
  approver_grant_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('appoint', 'end', 'issue', 'revoke')),
  project_id uuid REFERENCES public.research_projects(id),
  capability text,
  resource_id uuid NOT NULL,
  supersedes_id uuid UNIQUE,
  reason text NOT NULL CHECK (length(btrim(reason)) > 0),
  evidence text NOT NULL CHECK (length(btrim(evidence)) > 0),
  provenance text NOT NULL CHECK (length(btrim(provenance)) > 0),
  valid_from timestamptz NOT NULL,
  valid_to timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  request_content text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  UNIQUE (id, tenant_id, organization_id),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id, id),
  FOREIGN KEY (approver_grant_id, tenant_id) REFERENCES public.access_grants(id, tenant_id),
  FOREIGN KEY (supersedes_id, tenant_id, organization_id)
    REFERENCES public.research_governance_decisions(id, tenant_id, organization_id),
  CHECK (actor_id <> subject_user_id),
  CHECK (valid_to > valid_from),
  CHECK ((action IN ('end', 'revoke')) = (supersedes_id IS NOT NULL)),
  CHECK (
    (action IN ('appoint', 'end') AND project_id IS NOT NULL AND capability IS NULL)
    OR (action IN ('issue', 'revoke') AND project_id IS NULL AND capability IN (
      'research.ethics.approve', 'research.supervisor.assign', 'research.result.issue',
      'research.examiner.appoint', 'research.grant.issue'
    ) AND capability IS NOT NULL)
  )
);
CREATE INDEX research_governance_decisions_scope_resource_idx
  ON public.research_governance_decisions(tenant_id, organization_id, resource_id);
ALTER TABLE public.research_governance_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY research_governance_decisions_deny_direct
  ON public.research_governance_decisions FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.research_governance_decisions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.research_governance_decisions TO service_role;

CREATE FUNCTION public.research_governance_decisions_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'RESEARCH_GOVERNANCE_APPEND_ONLY';
END;
$$;
CREATE TRIGGER research_governance_decisions_immutable
BEFORE UPDATE OR DELETE ON public.research_governance_decisions
FOR EACH ROW EXECUTE FUNCTION public.research_governance_decisions_immutable();
CREATE TRIGGER research_governance_decisions_no_truncate
BEFORE TRUNCATE ON public.research_governance_decisions
FOR EACH STATEMENT EXECUTE FUNCTION public.research_governance_decisions_immutable();
COMMIT;
