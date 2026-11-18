-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-015..FR-017).
--
-- 1. recruitment_applications.version: the application version a decision is
--    recorded against. Starts at 1; a later correction appends a version (FR-013).
-- 2. recruitment_decisions: at most ONE decision per application (the unique
--    (tenant, school, application) row is the concurrency guard: a second
--    decision is refused and the first stands). Immutable: no update policy, and
--    no update path in the service. A decision records the reviewer, the exact
--    application version, the reviewed evidence digest and criteria revision, and
--    the source-linked reasons. intent_id plus digest make a retry replay the same
--    decision (FR-016, FR-017).
--
-- Recording a decision writes only this table and its audit row. It does not
-- issue an offer, convert employment, create a grant or dispatch a notice (FR-018).

ALTER TABLE public.recruitment_applications
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1 CHECK (version > 0);

CREATE TABLE IF NOT EXISTS public.recruitment_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  application_version integer NOT NULL CHECK (application_version > 0),
  requisition_id uuid NOT NULL,
  criteria_revision integer NOT NULL CHECK (criteria_revision > 0),
  evidence_digest text NOT NULL CHECK (length(evidence_digest) = 64),
  reviewer_user_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('proceed', 'decline')),
  reasons jsonb NOT NULL CHECK (jsonb_typeof(reasons) = 'array' AND jsonb_array_length(reasons) > 0),
  intent_id uuid NOT NULL,
  digest text NOT NULL CHECK (length(digest) = 64),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_decisions_one_per_application UNIQUE (tenant_id, organization_id, application_id),
  CONSTRAINT recruitment_decisions_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_decisions_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT recruitment_decisions_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_decisions_tenant ON public.recruitment_decisions (tenant_id);

ALTER TABLE public.recruitment_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_decisions_select_tenant" ON public.recruitment_decisions;
CREATE POLICY "recruitment_decisions_select_tenant" ON public.recruitment_decisions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_decisions_insert_tenant" ON public.recruitment_decisions;
CREATE POLICY "recruitment_decisions_insert_tenant" ON public.recruitment_decisions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
