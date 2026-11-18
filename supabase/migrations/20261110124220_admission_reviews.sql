-- BP-APPLICATION-REVIEW-001 / FR-003 (features/feature-04-admissions.md).
-- An authorized, conflict-checked review record. A review never decides
-- admission and never issues an offer; it only moves the application from
-- SUBMITTED to UNDER_REVIEW (the state change is in the service, under a
-- compare-and-set on the application version). Submitted evidence is not
-- verified by a review: this table has no verification or acceptance column.
-- A reviewer who declared a conflict is refused before a row exists, and the
-- CHECK below means the database refuses a conflicted row even if written
-- directly.

CREATE TABLE IF NOT EXISTS public.admission_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  reviewer_id uuid NOT NULL,
  review_state varchar(40) NOT NULL
    CHECK (review_state IN ('IN_REVIEW', 'READY_FOR_DECISION')),
  conflict_declared boolean NOT NULL DEFAULT false CHECK (conflict_declared = false),
  source_versions jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(source_versions) = 'object'),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admission_reviews_application
  ON public.admission_reviews (tenant_id, organization_id, application_id);

ALTER TABLE public.admission_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_reviews_select_tenant" ON public.admission_reviews
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_reviews_insert_tenant" ON public.admission_reviews
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
