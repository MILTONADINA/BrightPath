-- Feature 01 (BPA-ACADEMIC-PUBLICATION): versioned grade lifecycle.
-- FR-004..FR-012, FR-016, FR-017. Every table carries tenant_id AND the ADR-006
-- leaf organization_id with a composite same-scope foreign key. Backend-only:
-- service_role bypasses RLS; anon/authenticated are denied directly.
-- grade_versions is append-only (UPDATE/DELETE/TRUNCATE refused) so a published
-- value can never be erased: original, new value and reason stay linked.
BEGIN;

CREATE TABLE IF NOT EXISTS public.academic_publication_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  moderation_required boolean NOT NULL,
  appeal_enabled boolean NOT NULL,
  appeal_window_days integer NULL CHECK (appeal_window_days IS NULL OR appeal_window_days >= 1),
  appeal_evidence_minimum integer NULL CHECK (appeal_evidence_minimum IS NULL OR appeal_evidence_minimum >= 0),
  bulk_attendance_enabled boolean NOT NULL DEFAULT false,
  bulk_grade_draft_enabled boolean NOT NULL DEFAULT false,
  policy_document_ref text NULL,
  signed_by uuid NULL,
  signed_at timestamptz NULL,
  superseded_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_publication_policies_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT academic_publication_policies_signature_shape CHECK ((signed_at IS NULL) = (signed_by IS NULL)),
  CONSTRAINT academic_publication_policies_version_key UNIQUE (tenant_id, organization_id, version)
);

CREATE TABLE IF NOT EXISTS public.academic_publication_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  operation_id text NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  effect_digest text NOT NULL,
  result_ref uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_publication_intents_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT academic_publication_intents_key UNIQUE (tenant_id, organization_id, operation_id, actor_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.grade_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE RESTRICT,
  learner_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  state text NOT NULL CHECK (state IN ('DRAFT', 'SUBMITTED', 'RETURNED', 'MODERATED', 'APPROVED', 'REJECTED', 'PUBLISHED', 'WITHDRAWN')),
  source text NOT NULL CHECK (source IN ('PORTAL', 'BULK_DRAFT', 'CORRECTION', 'APPEAL_CORRECTION', 'REVIEW')),
  value numeric(12,4) NULL CHECK (value IS NULL OR value >= 0),
  max_value numeric(12,4) NOT NULL CHECK (max_value > 0),
  policy_version_id uuid NULL REFERENCES public.academic_publication_policies(id) ON DELETE RESTRICT,
  base_version integer NULL,
  supersedes_version_id uuid NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  correction_of_version_id uuid NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  appeal_id uuid NULL,
  reason text NULL CHECK (reason IS NULL OR char_length(btrim(reason)) BETWEEN 1 AND 500),
  acted_by uuid NOT NULL,
  acted_at timestamptz NOT NULL DEFAULT now(),
  intent_id uuid NOT NULL,
  CONSTRAINT grade_versions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT grade_versions_value_within_max CHECK (value IS NULL OR value <= max_value),
  CONSTRAINT grade_versions_chain_shape CHECK ((version = 1) = (base_version IS NULL)),
  CONSTRAINT grade_versions_correction_has_reason CHECK (
    source NOT IN ('CORRECTION', 'APPEAL_CORRECTION') OR (reason IS NOT NULL AND correction_of_version_id IS NOT NULL)
  ),
  CONSTRAINT grade_versions_chain_key UNIQUE (tenant_id, organization_id, assessment_id, learner_id, version)
);

CREATE INDEX IF NOT EXISTS grade_versions_intent_idx
  ON public.grade_versions (tenant_id, organization_id, assessment_id, intent_id);

CREATE TABLE IF NOT EXISTS public.grade_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  grade_version_id uuid NOT NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('MODERATION', 'APPROVAL')),
  reviewer_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('CONFIRMED', 'REVISION_REQUESTED', 'APPROVE', 'REJECT')),
  conflict_declared boolean NOT NULL CHECK (conflict_declared = false),
  note text NULL,
  base_version integer NOT NULL,
  result_version_id uuid NOT NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  decided_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grade_reviews_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT grade_reviews_one_decision_key UNIQUE (grade_version_id, kind)
);

CREATE INDEX IF NOT EXISTS grade_reviews_reviewer_idx
  ON public.grade_reviews (tenant_id, organization_id, reviewer_id);

CREATE TABLE IF NOT EXISTS public.grade_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  grade_version_id uuid NOT NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE RESTRICT,
  learner_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  audience text NOT NULL CHECK (audience IN ('AUTHORIZED_STAFF')),
  published_by uuid NOT NULL,
  published_at timestamptz NOT NULL DEFAULT now(),
  superseded_by_publication_id uuid NULL REFERENCES public.grade_publications(id) ON DELETE RESTRICT,
  withdrawn_at timestamptz NULL,
  withdrawn_by uuid NULL,
  withdrawn_reason text NULL,
  withdrawal_notice text NULL,
  CONSTRAINT grade_publications_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT grade_publications_withdrawal_shape CHECK (
    (withdrawn_at IS NULL) = (withdrawn_by IS NULL AND withdrawn_reason IS NULL)
  ),
  CONSTRAINT grade_publications_version_key UNIQUE (grade_version_id)
);

CREATE INDEX IF NOT EXISTS grade_publications_grade_idx
  ON public.grade_publications (tenant_id, organization_id, assessment_id, learner_id);

CREATE TABLE IF NOT EXISTS public.grade_current_projections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE RESTRICT,
  learner_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  state text NOT NULL CHECK (state IN ('PUBLISHED', 'WITHDRAWN')),
  current_version_id uuid NOT NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  current_publication_id uuid NULL REFERENCES public.grade_publications(id) ON DELETE RESTRICT,
  projection_version integer NOT NULL CHECK (projection_version >= 1),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grade_current_projections_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT grade_current_projections_state_shape CHECK (
    (state = 'PUBLISHED') = (current_publication_id IS NOT NULL)
  ),
  CONSTRAINT grade_current_projections_key UNIQUE (tenant_id, organization_id, assessment_id, learner_id)
);

CREATE TABLE IF NOT EXISTS public.grade_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE RESTRICT,
  learner_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  operation_id text NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  kind text NOT NULL,
  authored_payload jsonb NOT NULL,
  base_version integer NULL,
  current_version_id uuid NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  current_version integer NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT grade_conflicts_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION
);

CREATE INDEX IF NOT EXISTS grade_conflicts_grade_idx
  ON public.grade_conflicts (tenant_id, organization_id, assessment_id, learner_id);

CREATE TABLE IF NOT EXISTS public.grade_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  published_version_id uuid NOT NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  assessment_id uuid NOT NULL REFERENCES public.assessments(id) ON DELETE RESTRICT,
  learner_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  appellant_id uuid NOT NULL,
  grounds text NOT NULL CHECK (char_length(btrim(grounds)) BETWEEN 1 AND 2000),
  evidence_refs text[] NOT NULL DEFAULT '{}',
  policy_version_id uuid NOT NULL REFERENCES public.academic_publication_policies(id) ON DELETE RESTRICT,
  deadline_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('FILED', 'CONFIRMED', 'REMANDED', 'CORRECTED')),
  reviewer_id uuid NULL,
  reviewer_conflict_declared boolean NULL,
  decision_reason text NULL,
  next_review_notice text NULL,
  correction_version_id uuid NULL REFERENCES public.grade_versions(id) ON DELETE RESTRICT,
  filed_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz NULL,
  CONSTRAINT grade_appeals_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE NO ACTION,
  CONSTRAINT grade_appeals_decision_shape CHECK (
    (status = 'FILED') = (reviewer_id IS NULL AND decided_at IS NULL AND decision_reason IS NULL)
  ),
  CONSTRAINT grade_appeals_impartial CHECK (reviewer_id IS NULL OR reviewer_id <> appellant_id),
  CONSTRAINT grade_appeals_correction_shape CHECK ((status = 'CORRECTED') = (correction_version_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS grade_appeals_version_idx
  ON public.grade_appeals (tenant_id, organization_id, published_version_id);

CREATE UNIQUE INDEX IF NOT EXISTS grade_appeals_one_open_per_version
  ON public.grade_appeals (tenant_id, organization_id, published_version_id) WHERE status = 'FILED';

-- grade_versions is append-only: no UPDATE, DELETE or TRUNCATE by any role.
CREATE OR REPLACE FUNCTION public.bpa_grade_versions_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'grade_versions rows are immutable history (%)', TG_OP
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

REVOKE ALL ON FUNCTION public.bpa_grade_versions_append_only() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS grade_versions_append_only_guard ON public.grade_versions;
CREATE TRIGGER grade_versions_append_only_guard
  BEFORE UPDATE OR DELETE ON public.grade_versions
  FOR EACH ROW EXECUTE FUNCTION public.bpa_grade_versions_append_only();

DROP TRIGGER IF EXISTS grade_versions_no_truncate ON public.grade_versions;
CREATE TRIGGER grade_versions_no_truncate
  BEFORE TRUNCATE ON public.grade_versions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bpa_grade_versions_append_only();

REVOKE TRUNCATE ON public.grade_versions FROM service_role, authenticated, anon;

-- RLS on, deny direct client access (static, one block per table).
ALTER TABLE public.academic_publication_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_publication_policies_deny_direct ON public.academic_publication_policies;
CREATE POLICY academic_publication_policies_deny_direct ON public.academic_publication_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.academic_publication_policies FROM anon, authenticated;

ALTER TABLE public.academic_publication_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS academic_publication_intents_deny_direct ON public.academic_publication_intents;
CREATE POLICY academic_publication_intents_deny_direct ON public.academic_publication_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.academic_publication_intents FROM anon, authenticated;

ALTER TABLE public.grade_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_versions_deny_direct ON public.grade_versions;
CREATE POLICY grade_versions_deny_direct ON public.grade_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.grade_versions FROM anon, authenticated;

ALTER TABLE public.grade_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_reviews_deny_direct ON public.grade_reviews;
CREATE POLICY grade_reviews_deny_direct ON public.grade_reviews
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.grade_reviews FROM anon, authenticated;

ALTER TABLE public.grade_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_publications_deny_direct ON public.grade_publications;
CREATE POLICY grade_publications_deny_direct ON public.grade_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.grade_publications FROM anon, authenticated;

ALTER TABLE public.grade_current_projections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_current_projections_deny_direct ON public.grade_current_projections;
CREATE POLICY grade_current_projections_deny_direct ON public.grade_current_projections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.grade_current_projections FROM anon, authenticated;

ALTER TABLE public.grade_conflicts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_conflicts_deny_direct ON public.grade_conflicts;
CREATE POLICY grade_conflicts_deny_direct ON public.grade_conflicts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.grade_conflicts FROM anon, authenticated;

ALTER TABLE public.grade_appeals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS grade_appeals_deny_direct ON public.grade_appeals;
CREATE POLICY grade_appeals_deny_direct ON public.grade_appeals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.grade_appeals FROM anon, authenticated;

COMMIT;
