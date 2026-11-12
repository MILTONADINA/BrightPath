-- BPB-RESEARCH-SUPERVISION FR-012 / FR-013 - examiner appointment.
--
-- Expand-only. Adds:
--   examiner_rules        programme examiner rule, versioned. external_examiner_required
--                         and viva_required are NULLABLE with NO defaults: NULL means the
--                         programme has not decided, and the appointment refuses with
--                         RESEARCH.RULE.NOT_CONFIGURED until it is configured.
--   examiner_appointments append-only appointment rows. Each carries the rule version it
--                         was decided against; UNIQUE (tenant_id, intent_id) makes a
--                         replay return the committed row.
--   research_capability_grants capability vocabulary widened to research.examiner.appoint
--                         (constraint replaced; no grant row is created here).
--
-- Scope: tenant_id and the ADR-006 leaf organization_id on every table, with the
-- composite same-tenant school foreign key. RLS is enabled and anon/authenticated are
-- revoked; the backend (service_role) predicates tenant and school explicitly.

BEGIN;

ALTER TABLE public.research_capability_grants
  DROP CONSTRAINT research_capability_grants_capability_check;
ALTER TABLE public.research_capability_grants
  ADD CONSTRAINT research_capability_grants_capability_check
    CHECK (capability IN (
      'research.ethics.approve',
      'research.supervisor.assign',
      'research.result.issue',
      'research.examiner.appoint'
    ));

CREATE TABLE public.examiner_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL,
  version INTEGER NOT NULL,
  external_examiner_required BOOLEAN,
  viva_required BOOLEAN,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT examiner_rules_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT examiner_rules_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT examiner_rules_version_check CHECK (version >= 1),
  CONSTRAINT examiner_rules_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT examiner_rules_version_key UNIQUE (tenant_id, programme_id, version)
);

ALTER TABLE public.examiner_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.examiner_rules FROM anon, authenticated;
CREATE POLICY examiner_rules_deny_direct ON public.examiner_rules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TABLE public.examiner_appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  examiner_id UUID NOT NULL,
  external BOOLEAN NOT NULL,
  rule_version INTEGER NOT NULL,
  appointed_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT examiner_appointments_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT examiner_appointments_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT examiner_appointments_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT examiner_appointments_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX examiner_appointments_project_idx
  ON public.examiner_appointments (tenant_id, project_id, created_at);

ALTER TABLE public.examiner_appointments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.examiner_appointments FROM anon, authenticated;
CREATE POLICY examiner_appointments_deny_direct ON public.examiner_appointments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
