-- BPB-RESEARCH-SUPERVISION FR-020 / FR-021 / US-77.12 - capstone rules.
--
-- Expand-only. Adds capstone_rules: the independently versioned capstone/project rule
-- of one programme. duration_days, examiner_requirement and award_includes_assessment
-- are NULLABLE with NO defaults: NULL means the programme has not decided, and every
-- capstone activity refuses with RESEARCH.RULE.NOT_CONFIGURED until it is configured
-- (LB-07). required_authorities lists the ethics, safety, privacy, ip, accessibility
-- and integrity authorities that block the affected activity whatever the level label.
-- No spec'd operation writes this table.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id, with the composite same-tenant
-- school foreign key. RLS is enabled and anon/authenticated are revoked; the backend
-- (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.capstone_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL,
  version INTEGER NOT NULL,
  duration_days INTEGER,
  examiner_requirement TEXT,
  required_authorities TEXT[] NOT NULL,
  award_includes_assessment BOOLEAN,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT capstone_rules_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT capstone_rules_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT capstone_rules_version_check CHECK (version >= 1),
  CONSTRAINT capstone_rules_duration_check
    CHECK (duration_days IS NULL OR duration_days > 0),
  CONSTRAINT capstone_rules_examiner_check
    CHECK (examiner_requirement IS NULL
      OR examiner_requirement IN ('external', 'internal', 'none')),
  CONSTRAINT capstone_rules_authorities_check
    CHECK (required_authorities <@ ARRAY[
      'ethics', 'safety', 'privacy', 'ip', 'accessibility', 'integrity'
    ]::TEXT[]),
  CONSTRAINT capstone_rules_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT capstone_rules_version_key UNIQUE (tenant_id, programme_id, version)
);

ALTER TABLE public.capstone_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.capstone_rules FROM anon, authenticated;
CREATE POLICY capstone_rules_deny_direct ON public.capstone_rules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
