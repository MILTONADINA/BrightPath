-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-005).
--
-- 1. recruitment_assessments: one structured scorecard per interviewer per
--    application, scored against the requisition's approved criterion revision.
--    `notes_minimised` is the only free text and is kept on this row only.
-- 2. recruitment_accommodations: reasonable accommodations for an interview, in
--    a SEPARATE table with its own audience. No scorecard, decision packet or
--    assessment read joins to it, so accommodation data never reaches a scorer.
--
-- Each row is tenant- and school-scoped with a composite foreign key to its
-- application, carries an intent_id for idempotent retry, and has RLS enabled.
-- The tables are append-only (no update policy).

CREATE TABLE IF NOT EXISTS public.recruitment_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  interviewer_user_id uuid NOT NULL,
  criterion_version integer NOT NULL CHECK (criterion_version > 0),
  scores jsonb NOT NULL CHECK (jsonb_typeof(scores) = 'object' AND scores <> '{}'::jsonb),
  notes_minimised text CHECK (notes_minimised IS NULL OR length(notes_minimised) <= 500),
  intent_id uuid NOT NULL,
  digest text NOT NULL CHECK (length(digest) = 64),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_assessments_one_per_interviewer UNIQUE (tenant_id, organization_id, application_id, interviewer_user_id),
  CONSTRAINT recruitment_assessments_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_assessments_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_assessments_tenant ON public.recruitment_assessments (tenant_id);

ALTER TABLE public.recruitment_assessments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_assessments_select_tenant" ON public.recruitment_assessments;
CREATE POLICY "recruitment_assessments_select_tenant" ON public.recruitment_assessments
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_assessments_insert_tenant" ON public.recruitment_assessments;
CREATE POLICY "recruitment_assessments_insert_tenant" ON public.recruitment_assessments
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.recruitment_accommodations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  note text NOT NULL CHECK (length(note) BETWEEN 1 AND 500),
  recorded_by_user_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  digest text NOT NULL CHECK (length(digest) = 64),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_accommodations_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_accommodations_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_accommodations_tenant ON public.recruitment_accommodations (tenant_id);

ALTER TABLE public.recruitment_accommodations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_accommodations_select_tenant" ON public.recruitment_accommodations;
CREATE POLICY "recruitment_accommodations_select_tenant" ON public.recruitment_accommodations
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_accommodations_insert_tenant" ON public.recruitment_accommodations;
CREATE POLICY "recruitment_accommodations_insert_tenant" ON public.recruitment_accommodations
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
