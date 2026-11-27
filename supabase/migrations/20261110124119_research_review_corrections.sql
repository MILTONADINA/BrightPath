-- BPB-RESEARCH-SUPERVISION FR-006 / US-77.3 - append-only review corrections and appeals.

--
-- Expand-only. Adds research_review_corrections: a correction or an appeal is a
-- new row that references the panel decision it answers. The decision row in
-- research_proposal_reviews is never updated, so the original outcome is always
-- retained. The row never grants data-collection permission (FR-002).
--
-- UNIQUE (tenant_id, intent_id) makes a replay return the committed row.
--
-- Scope: tenant_id and the ADR-006 leaf organization_id. RLS is enabled and
-- anon/authenticated are revoked: the backend (service_role) predicates tenant
-- and school explicitly.

BEGIN;

CREATE TABLE public.research_review_corrections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  review_id UUID NOT NULL REFERENCES public.research_proposal_reviews(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  reasons TEXT[] NOT NULL DEFAULT '{}',
  actor_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_review_corrections_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_review_corrections_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_review_corrections_kind_check
    CHECK (kind IN ('correction', 'appeal')),
  CONSTRAINT research_review_corrections_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_review_corrections_intent_key
    UNIQUE (tenant_id, intent_id)
);

CREATE INDEX research_review_corrections_review_idx
  ON public.research_review_corrections (tenant_id, review_id, created_at DESC);

ALTER TABLE public.research_review_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_review_corrections FROM anon, authenticated;

COMMIT;
