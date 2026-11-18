-- BPB-RESEARCH-SUPERVISION FR-007 / US-77.4 - ethics and safety scope gate.

-- Expand-only. Adds research_ethics_approvals (effective-dated scope of subject
-- classes and sites for one project) and research_collection_events (an allowed
-- research-data collection write, recorded only after the gate passes).
--
-- A revocation or suspension is a state change on the approval row that carries
-- its own instant (state_changed_at) and replay key (state_intent_id). Scope
-- columns are never edited after recording.
--
-- Both intent keys are UNIQUE (tenant_id, intent_id) so a replay returns the
-- committed row. RLS is enabled and anon/authenticated are revoked: the backend
-- (service_role) predicates tenant and school explicitly.

BEGIN;

CREATE TABLE public.research_ethics_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  scope TEXT[] NOT NULL,
  site_ids TEXT[] NOT NULL DEFAULT '{}',
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ NULL,
  state TEXT NOT NULL DEFAULT 'active',
  state_changed_at TIMESTAMPTZ NULL,
  state_intent_id UUID NULL,
  state_intent_digest TEXT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  recorded_by UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_ethics_approvals_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_ethics_approvals_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_ethics_approvals_scope_check
    CHECK (
      cardinality(scope) > 0
      AND scope <@ ARRAY['people', 'animals', 'sensitive_data', 'hazardous_work', 'external_site']::TEXT[]
    ),
  CONSTRAINT research_ethics_approvals_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT research_ethics_approvals_state_check
    CHECK (state IN ('active', 'revoked')),
  CONSTRAINT research_ethics_approvals_state_change_check
    CHECK ((state = 'active') = (state_changed_at IS NULL)),
  CONSTRAINT research_ethics_approvals_state_intent_check
    CHECK ((state = 'active') = (state_intent_id IS NULL)),
  CONSTRAINT research_ethics_approvals_state_digest_check
    CHECK ((state_intent_id IS NULL) = (state_intent_digest IS NULL)),
  CONSTRAINT research_ethics_approvals_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_ethics_approvals_intent_key
    UNIQUE (tenant_id, intent_id),
  CONSTRAINT research_ethics_approvals_state_intent_key
    UNIQUE (tenant_id, state_intent_id)
);

CREATE INDEX research_ethics_approvals_project_idx
  ON public.research_ethics_approvals (tenant_id, project_id, recorded_at DESC);

CREATE TABLE public.research_collection_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  subjects TEXT[] NOT NULL,
  site_ids TEXT[] NOT NULL DEFAULT '{}',
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  recorded_by UUID NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_collection_events_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_collection_events_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_collection_events_subjects_check
    CHECK (
      cardinality(subjects) > 0
      AND subjects <@ ARRAY['people', 'animals', 'sensitive_data', 'hazardous_work', 'external_site']::TEXT[]
    ),
  CONSTRAINT research_collection_events_digest_check
    CHECK (intent_digest ~ '^[a-f0-9]{64}$'),
  CONSTRAINT research_collection_events_intent_key
    UNIQUE (tenant_id, intent_id)
);

CREATE INDEX research_collection_events_project_idx
  ON public.research_collection_events (tenant_id, project_id, recorded_at DESC);

ALTER TABLE public.research_ethics_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_collection_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_ethics_approvals FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_collection_events FROM anon, authenticated;

COMMIT;
