-- BPB-RESEARCH-SUPERVISION FR-015 / US-77.8 - corrections bound to the examined version.
--
-- Expand-only. Adds:
--   research_correction_cycles  append-only correction resubmissions. Each cycle
--                               records the examined base version it was made against,
--                               the content digest of the resubmitted bytes and the
--                               resubmitted version number. Prior examined versions in
--                               research_thesis_submissions are never changed.
--                               UNIQUE (tenant, project, resubmitted_version) and
--                               UNIQUE (tenant, intent_id) make a replay return the
--                               committed cycle.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id on every table, with the
-- composite same-tenant school foreign key. RLS is enabled and anon/authenticated are
-- revoked; the backend (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.research_correction_cycles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  base_version INTEGER NOT NULL,
  resubmitted_version INTEGER NOT NULL,
  content_digest TEXT NOT NULL,
  submitted_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_correction_cycles_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_correction_cycles_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_correction_cycles_base_check CHECK (base_version >= 1),
  CONSTRAINT research_correction_cycles_resubmitted_check
    CHECK (resubmitted_version >= 1),
  CONSTRAINT research_correction_cycles_digest_check
    CHECK (content_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_correction_cycles_intent_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_correction_cycles_version_key
    UNIQUE (tenant_id, project_id, resubmitted_version),
  CONSTRAINT research_correction_cycles_intent_key
    UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.research_correction_cycles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_correction_cycles FROM anon, authenticated;
CREATE POLICY research_correction_cycles_deny_direct ON public.research_correction_cycles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
