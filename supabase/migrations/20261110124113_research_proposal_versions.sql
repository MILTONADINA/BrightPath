-- BPB-RESEARCH-SUPERVISION FR-003 / US-77.2 - immutable proposal versions.
--
-- Expand-only. Adds the append-only research_proposal_versions table: each
-- proposal change is a new row carrying its content digest, the transition that
-- produced it, its provenance and its actor. Rows are never updated or deleted;
-- a superseded version stays retrievable. UNIQUE (tenant_id, project_id, version)
-- refuses a forked version number, and UNIQUE (tenant_id, intent_id) makes a
-- replay return the committed row.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id with a composite
-- same-tenant school foreign key. RLS is enabled and anon/authenticated are
-- revoked: the backend (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.research_proposal_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  content_digest TEXT NOT NULL,
  transition TEXT NOT NULL,
  provenance TEXT NOT NULL,
  actor_id UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_proposal_versions_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_proposal_versions_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_proposal_versions_version_check
    CHECK (version >= 1),
  CONSTRAINT research_proposal_versions_digest_check
    CHECK (content_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_proposal_versions_transition_check
    CHECK (transition IN ('submitted', 'approved', 'revision_required', 'rejected', 'referred_for_ethics', 'superseded')),
  CONSTRAINT research_proposal_versions_provenance_check
    CHECK (provenance IN ('AUTHORED', 'IMPORTED')),
  CONSTRAINT research_proposal_versions_intent_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_proposal_versions_project_version_key
    UNIQUE (tenant_id, project_id, version),
  CONSTRAINT research_proposal_versions_intent_key
    UNIQUE (tenant_id, intent_id)
);

CREATE INDEX research_proposal_versions_project_idx
  ON public.research_proposal_versions (tenant_id, project_id, version DESC);

ALTER TABLE public.research_proposal_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_proposal_versions FROM anon, authenticated;

COMMIT;
