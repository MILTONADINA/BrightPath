-- BPB-RESEARCH-SUPERVISION FR-010 / FR-009 / US-77.5 - draft lineage and purpose grants.
--
-- Expand-only. research_draft_objects holds immutable, content-addressed draft
-- versions with a quarantine state, an explicit IP/data classification and a
-- required retention period. research_data_grants holds one grant per holder,
-- project and PURPOSE: draft_access, participant_data and public_disclosure are
-- separate purposes with no inheritance between them.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id with composite same-tenant
-- school foreign keys. RLS on; anon/authenticated revoked; the backend predicates
-- tenant and school on every query.

BEGIN;

CREATE TABLE public.research_draft_objects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  parent_version INTEGER,
  content_digest TEXT NOT NULL,
  -- Opaque object reference issued by the quarantine-first file lifecycle; never a URL.
  object_ref TEXT NOT NULL,
  quarantine_state TEXT NOT NULL DEFAULT 'pending_scan',
  classification TEXT NOT NULL,
  retention_days INTEGER NOT NULL,
  recorded_by UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_draft_objects_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_draft_objects_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_draft_objects_version_check CHECK (version >= 1),
  CONSTRAINT research_draft_objects_parent_check
    CHECK (parent_version IS NULL OR parent_version < version),
  CONSTRAINT research_draft_objects_digest_check
    CHECK (content_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT research_draft_objects_state_check
    CHECK (quarantine_state IN ('pending_scan', 'usable', 'quarantined', 'rejected')),
  CONSTRAINT research_draft_objects_classification_check
    CHECK (classification IN ('confidential', 'ip_restricted')),
  CONSTRAINT research_draft_objects_retention_check
    CHECK (retention_days BETWEEN 1 AND 36500),
  CONSTRAINT research_draft_objects_version_key UNIQUE (tenant_id, project_id, version),
  CONSTRAINT research_draft_objects_digest_key UNIQUE (tenant_id, project_id, content_digest),
  CONSTRAINT research_draft_objects_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX research_draft_objects_project_idx
  ON public.research_draft_objects (tenant_id, project_id, version DESC);

CREATE TABLE public.research_data_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  holder_user_id UUID NOT NULL,
  purpose TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  granted_by UUID NOT NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  intent_id UUID NOT NULL,
  CONSTRAINT research_data_grants_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_data_grants_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_data_grants_purpose_check
    CHECK (purpose IN ('draft_access', 'participant_data', 'public_disclosure')),
  CONSTRAINT research_data_grants_intent_key UNIQUE (tenant_id, intent_id)
);
-- At most one active grant per holder, project and purpose.
CREATE UNIQUE INDEX research_data_grants_active_key
  ON public.research_data_grants (tenant_id, project_id, holder_user_id, purpose)
  WHERE active;

ALTER TABLE public.research_draft_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_data_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_draft_objects FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_data_grants FROM anon, authenticated;

COMMIT;
