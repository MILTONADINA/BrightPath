-- BPB-RESEARCH-SUPERVISION FR-023 - school timezone policy and school-local calendar
-- intervals (INV-TIME-001).
--
-- Expand-only. Organizations carry no timezone column, so the school timezone is a
-- versioned policy record with NO default: a school without a policy row cannot
-- record an interval (the service refuses with RESEARCH.RULE.NOT_CONFIGURED). An
-- interval stores both absolute instants, the IANA timezone and timezone-rule version
-- in force, and the school-local start and end days it was compared on.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id with composite same-tenant
-- school foreign keys. RLS on; anon/authenticated revoked; the backend predicates
-- tenant and school on every query.

BEGIN;

CREATE TABLE public.research_school_time_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  timezone TEXT NOT NULL,
  timezone_rule_version TEXT NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  recorded_by UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_school_time_policies_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_school_time_policies_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_school_time_policies_timezone_check
    CHECK (length(btrim(timezone)) > 0),
  CONSTRAINT research_school_time_policies_rule_check
    CHECK (length(btrim(timezone_rule_version)) > 0),
  CONSTRAINT research_school_time_policies_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE public.research_calendar_intervals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL,
  timezone_rule_version TEXT NOT NULL,
  start_day DATE NOT NULL,
  end_day DATE NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  recorded_by UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_calendar_intervals_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_calendar_intervals_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_calendar_intervals_kind_check
    CHECK (kind IN ('defence', 'deadline')),
  CONSTRAINT research_calendar_intervals_order_check CHECK (ends_at > starts_at),
  CONSTRAINT research_calendar_intervals_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX research_school_time_policies_school_idx
  ON public.research_school_time_policies (tenant_id, organization_id, recorded_at DESC);
CREATE INDEX research_calendar_intervals_project_idx
  ON public.research_calendar_intervals (tenant_id, project_id, kind, recorded_at DESC);

ALTER TABLE public.research_school_time_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_calendar_intervals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_school_time_policies FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_calendar_intervals FROM anon, authenticated;

COMMIT;
