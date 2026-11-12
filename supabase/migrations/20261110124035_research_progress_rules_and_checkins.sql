-- BPB-RESEARCH-SUPERVISION FR-008 / US-77.4 - progress check-in rules and records.
--
-- Expand-only. A progress rule is a programme-approved, versioned record. It has
-- NO default frequency: a programme without a rule has no row, and the service
-- refuses a check-in with RESEARCH.RULE.NOT_CONFIGURED. A check-in record keeps
-- the rule version and the frequency it was recorded under, the minimum audience
-- the rule names, and the next due instant.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id with composite same-tenant
-- school foreign keys. RLS on; anon/authenticated revoked; the backend predicates
-- tenant and school on every query.

BEGIN;

CREATE TABLE public.research_progress_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  frequency_days INTEGER NOT NULL,
  minimum_audience TEXT[] NOT NULL,
  intent_id UUID NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_progress_rules_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_progress_rules_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_progress_rules_version_check CHECK (version >= 1),
  CONSTRAINT research_progress_rules_frequency_check
    CHECK (frequency_days BETWEEN 1 AND 366),
  CONSTRAINT research_progress_rules_audience_check
    CHECK (
      cardinality(minimum_audience) >= 1
      AND minimum_audience <@ ARRAY['student_self', 'supervisor_assigned']::TEXT[]
    ),
  CONSTRAINT research_progress_rules_version_key
    UNIQUE (tenant_id, programme_id, version),
  CONSTRAINT research_progress_rules_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.research_progress_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  rule_id UUID NOT NULL REFERENCES public.research_progress_rules(id) ON DELETE NO ACTION,
  rule_version INTEGER NOT NULL,
  frequency_days INTEGER NOT NULL,
  audience TEXT[] NOT NULL,
  summary TEXT NOT NULL,
  next_due_at TIMESTAMPTZ NOT NULL,
  recorded_by UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  CONSTRAINT research_progress_records_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_progress_records_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_progress_records_frequency_check
    CHECK (frequency_days BETWEEN 1 AND 366),
  CONSTRAINT research_progress_records_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX research_progress_records_project_idx
  ON public.research_progress_records (tenant_id, project_id, recorded_at DESC);
CREATE INDEX research_progress_rules_programme_idx
  ON public.research_progress_rules (tenant_id, programme_id, version DESC);

ALTER TABLE public.research_progress_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_progress_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_progress_rules FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_progress_records FROM anon, authenticated;

COMMIT;
