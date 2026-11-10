-- BPB-RESEARCH-SUPERVISION FR-006 / FR-005 / US-77.3 - reasoned panel review.
--
-- Expand-only. Adds the panel authority rows a panel decision must hold, the
-- examined proposal version on the project, and the immutable review decision
-- record with its feedback audience list, refusal reasons and appeal state.
-- Feedback is released only to the audiences recorded on the decision; the
-- internal notes column is never released by a read path.
--
-- Scope: every table carries tenant_id and the ADR-006 leaf organization_id with
-- a composite same-tenant school foreign key. RLS is enabled and anon/authenticated
-- are revoked: the backend (service_role) predicates tenant and school explicitly.

BEGIN;

ALTER TABLE public.research_projects
  ADD COLUMN IF NOT EXISTS proposal_version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE public.research_projects
  DROP CONSTRAINT IF EXISTS research_projects_proposal_version_check;
ALTER TABLE public.research_projects
  ADD CONSTRAINT research_projects_proposal_version_check
  CHECK (proposal_version >= 1);

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

-- Panel authority: a staff member may decide on one project's proposal only
-- while a row for that project is in force.
CREATE TABLE public.research_panel_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  staff_id UUID NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  valid_to TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_panel_members_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_panel_members_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_panel_members_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT research_panel_members_key
    UNIQUE (tenant_id, project_id, staff_id, valid_from)
);
CREATE INDEX research_panel_members_project_idx
  ON public.research_panel_members (tenant_id, project_id);

-- Immutable panel decision on one exact examined version. Replays of the same
-- intent return the committed row; a different payload under the same intent is
-- refused by the service.
CREATE TABLE public.research_proposal_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  project_id UUID NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  examined_version INTEGER NOT NULL,
  decision TEXT NOT NULL,
  reasons TEXT[] NOT NULL DEFAULT '{}',
  feedback_audiences TEXT[] NOT NULL DEFAULT '{}',
  appeal_state TEXT NOT NULL,
  internal_notes TEXT,
  panel_member_id UUID NOT NULL,
  intent_id UUID NOT NULL,
  intent_digest TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_proposal_reviews_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_proposal_reviews_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_proposal_reviews_version_check
    CHECK (examined_version >= 1),
  CONSTRAINT research_proposal_reviews_decision_check
    CHECK (decision IN ('approve', 'require_revision', 'reject', 'refer_for_ethics')),
  CONSTRAINT research_proposal_reviews_audience_check
    CHECK (feedback_audiences <@ ARRAY['student_self', 'supervisor_assigned', 'registrar_scope']::TEXT[]),
  CONSTRAINT research_proposal_reviews_appeal_check
    CHECK (
      (decision = 'approve' AND appeal_state = 'not_applicable')
      OR (decision <> 'approve' AND appeal_state = 'open')
    ),
  CONSTRAINT research_proposal_reviews_reason_check
    CHECK (decision = 'approve' OR cardinality(reasons) >= 1),
  CONSTRAINT research_proposal_reviews_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX research_proposal_reviews_project_idx
  ON public.research_proposal_reviews (tenant_id, project_id, created_at DESC);

ALTER TABLE public.research_panel_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_proposal_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_panel_members FROM anon, authenticated;
REVOKE ALL ON TABLE public.research_proposal_reviews FROM anon, authenticated;

COMMIT;
