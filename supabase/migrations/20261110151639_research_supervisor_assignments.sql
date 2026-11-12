-- BPB-RESEARCH-SUPERVISION FR-004 / FR-018 / US-77.2 - supervisor assignment.
--
-- Expand-only. Adds:
--   supervision_rules            programme rule, versioned, NO defaults. capacity
--                                is nullable: NULL means the programme has not
--                                decided it, and the assignment refuses.
--   supervisor_assignments       append-only assignment rows. Each row carries the
--                                rule version and the proposal version it was
--                                decided against; UNIQUE (tenant_id, intent_id)
--                                makes a replay return the committed row.
--   staff_research_qualifications  effective-dated qualification codes per staff.
--   supervisor_conflict_declarations  declared conflicts between a staff member
--                                and a person (for example a relative).
--
-- Scope: tenant_id and the ADR-006 leaf organization_id on every table, with the
-- composite same-tenant school foreign key used by the proposal-version table.
-- staff(id) and research_projects(id) are plain foreign keys (staff has no
-- (tenant_id, id) key). RLS is enabled and anon/authenticated are revoked; the
-- backend (service_role) predicates tenant and school explicitly. Each table also
-- carries the deny-direct policy that check-migration-rls.mjs requires.

BEGIN;

CREATE TABLE public.supervision_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  programme_id UUID NOT NULL,
  version INTEGER NOT NULL,
  qualifications TEXT[] NOT NULL,
  capacity INTEGER,
  co_supervisor_allowed BOOLEAN NOT NULL,
  requires_proposal_review BOOLEAN NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT supervision_rules_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT supervision_rules_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT supervision_rules_version_check CHECK (version >= 1),
  CONSTRAINT supervision_rules_capacity_check CHECK (capacity IS NULL OR capacity >= 0),
  CONSTRAINT supervision_rules_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT supervision_rules_version_key UNIQUE (tenant_id, programme_id, version)
);

ALTER TABLE public.supervision_rules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.supervision_rules FROM anon, authenticated;
CREATE POLICY supervision_rules_deny_direct ON public.supervision_rules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TABLE public.supervisor_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  supervisor_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE NO ACTION,
  role TEXT NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  rule_version INTEGER NOT NULL,
  proposal_version INTEGER NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT supervisor_assignments_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT supervisor_assignments_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT supervisor_assignments_role_check
    CHECK (role IN ('supervisor', 'co_supervisor')),
  CONSTRAINT supervisor_assignments_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT supervisor_assignments_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT supervisor_assignments_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX supervisor_assignments_supervisor_idx
  ON public.supervisor_assignments (tenant_id, supervisor_id, valid_to);

ALTER TABLE public.supervisor_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.supervisor_assignments FROM anon, authenticated;
CREATE POLICY supervisor_assignments_deny_direct ON public.supervisor_assignments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TABLE public.staff_research_qualifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT staff_research_qualifications_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT staff_research_qualifications_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT staff_research_qualifications_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE INDEX staff_research_qualifications_staff_idx
  ON public.staff_research_qualifications (tenant_id, staff_id);

ALTER TABLE public.staff_research_qualifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.staff_research_qualifications FROM anon, authenticated;
CREATE POLICY staff_research_qualifications_deny_direct ON public.staff_research_qualifications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE TABLE public.supervisor_conflict_declarations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  person_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT supervisor_conflict_declarations_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT supervisor_conflict_declarations_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT supervisor_conflict_declarations_key
    UNIQUE (tenant_id, staff_id, person_id)
);

ALTER TABLE public.supervisor_conflict_declarations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.supervisor_conflict_declarations FROM anon, authenticated;
CREATE POLICY supervisor_conflict_declarations_deny_direct ON public.supervisor_conflict_declarations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
