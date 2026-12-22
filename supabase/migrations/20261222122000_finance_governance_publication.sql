BEGIN;

-- A1-A4: school-authored immutable policy and decision versions. No legacy
-- rows are mapped, updated, reclassified or deleted by this expand-only step.
CREATE TABLE public.finance_governance_drafts (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('FUND_POLICY','PROVIDER_POLICY','FUND','PROVIDER')),
  subject_ref text NOT NULL CHECK (length(btrim(subject_ref)) BETWEEN 1 AND 500),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  created_by uuid NOT NULL REFERENCES public.users(id),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, organization_id) REFERENCES public.organizations(tenant_id,id),
  UNIQUE (tenant_id, organization_id, id),
  UNIQUE (tenant_id, organization_id, created_by, intent_id)
);
CREATE INDEX finance_governance_drafts_scope_idx
  ON public.finance_governance_drafts(tenant_id,organization_id,family,id);

CREATE UNIQUE INDEX restricted_funds_governance_scope_key
  ON public.restricted_funds(tenant_id,organization_id,id);

CREATE TABLE public.finance_governance_versions (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  family text NOT NULL CHECK (family IN ('FUND_POLICY','PROVIDER_POLICY','FUND','PROVIDER')),
  subject_ref text NOT NULL,
  version integer NOT NULL CHECK (version > 0),
  draft_id uuid NOT NULL,
  policy_version_id uuid,
  supersedes_id uuid,
  event_kind text NOT NULL CHECK (event_kind IN ('PUBLISH','RETIRE')),
  content jsonb NOT NULL CHECK (jsonb_typeof(content) = 'object'),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz NOT NULL CHECK (effective_to > effective_from),
  created_by uuid NOT NULL REFERENCES public.users(id),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  evidence_ref text NOT NULL CHECK (length(btrim(evidence_ref)) BETWEEN 1 AND 500),
  provenance_ref text NOT NULL CHECK (length(btrim(provenance_ref)) BETWEEN 1 AND 500),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  fund_id uuid,
  provider_decision_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id,organization_id,fund_id)
    REFERENCES public.restricted_funds(tenant_id,organization_id,id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (tenant_id,organization_id,provider_decision_id)
    REFERENCES public.provider_operation_decisions(tenant_id,organization_id,id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (tenant_id,organization_id) REFERENCES public.organizations(tenant_id,id),
  FOREIGN KEY (tenant_id,organization_id,draft_id)
    REFERENCES public.finance_governance_drafts(tenant_id,organization_id,id),
  UNIQUE (tenant_id,organization_id,id),
  UNIQUE (tenant_id,organization_id,family,subject_ref,version),
  UNIQUE (tenant_id,organization_id,created_by,intent_id),
  UNIQUE (supersedes_id),
  FOREIGN KEY (tenant_id,organization_id,policy_version_id)
    REFERENCES public.finance_governance_versions(tenant_id,organization_id,id),
  FOREIGN KEY (tenant_id,organization_id,supersedes_id)
    REFERENCES public.finance_governance_versions(tenant_id,organization_id,id),
  CHECK ((family IN ('FUND_POLICY','PROVIDER_POLICY') AND policy_version_id IS NULL)
    OR (family IN ('FUND','PROVIDER') AND policy_version_id IS NOT NULL)),
  CHECK (fund_id IS NULL OR family = 'FUND'),
  CHECK (provider_decision_id IS NULL OR family = 'PROVIDER')
);
CREATE INDEX finance_governance_versions_scope_idx
  ON public.finance_governance_versions(tenant_id,organization_id,family,subject_ref,version DESC);

ALTER TABLE public.restricted_funds ADD COLUMN governance_version_id uuid
  REFERENCES public.finance_governance_versions(id);
ALTER TABLE public.provider_operation_decisions ADD COLUMN governance_version_id uuid
  REFERENCES public.finance_governance_versions(id);
CREATE UNIQUE INDEX restricted_funds_governance_version_idx
  ON public.restricted_funds(governance_version_id) WHERE governance_version_id IS NOT NULL;
CREATE UNIQUE INDEX provider_decisions_governance_version_idx
  ON public.provider_operation_decisions(governance_version_id) WHERE governance_version_id IS NOT NULL;

CREATE FUNCTION public.finance_governance_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'finance governance history is append-only' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER finance_governance_drafts_immutable BEFORE UPDATE OR DELETE
  ON public.finance_governance_drafts FOR EACH ROW EXECUTE FUNCTION public.finance_governance_append_only();
CREATE TRIGGER finance_governance_drafts_no_truncate BEFORE TRUNCATE
  ON public.finance_governance_drafts FOR EACH STATEMENT EXECUTE FUNCTION public.finance_governance_append_only();
CREATE TRIGGER finance_governance_versions_immutable BEFORE UPDATE OR DELETE
  ON public.finance_governance_versions FOR EACH ROW EXECUTE FUNCTION public.finance_governance_append_only();
CREATE TRIGGER finance_governance_versions_no_truncate BEFORE TRUNCATE
  ON public.finance_governance_versions FOR EACH STATEMENT EXECUTE FUNCTION public.finance_governance_append_only();

ALTER TABLE public.finance_governance_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_governance_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.finance_governance_drafts, public.finance_governance_versions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.finance_governance_drafts, public.finance_governance_versions TO service_role;
CREATE POLICY finance_governance_drafts_deny_direct ON public.finance_governance_drafts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY finance_governance_versions_deny_direct ON public.finance_governance_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
