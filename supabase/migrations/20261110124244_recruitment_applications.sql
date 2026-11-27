-- BPA-RECRUITMENT (features/feature-32-recruitment.md FR-011, FR-012, FR-014).
--
-- 1. recruitment_applications: one application against one PUBLISHED
--    requisition version. `fields` holds only allowlisted keys (screened by the
--    service before any write). `contact_hash` is a one-way digest used only to
--    raise a duplicate-review flag; matching contacts never merge people.
-- 2. recruitment_application_intents: durable idempotency for submission, bound
--    to an operation and a semantic digest (a reused intent with another digest
--    is a conflict).
--
-- Submission writes only these tables and the audit row. It creates no account,
-- employee, offer, payee, role or message (FR-014). Every table is tenant- and
-- school-scoped with composite same-scope foreign keys and RLS enabled.

-- ============================================================
-- recruitment_applications
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  requisition_id uuid NOT NULL,
  requisition_revision integer NOT NULL CHECK (requisition_revision > 0),
  fields jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(fields) = 'object'),
  contact_hash text CHECK (contact_hash IS NULL OR length(contact_hash) = 64),
  duplicate_review_flag boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted')),
  submitted_by_user_id uuid NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_applications_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT recruitment_applications_requisition_scope FOREIGN KEY (tenant_id, organization_id, requisition_id)
    REFERENCES public.recruitment_requisitions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_recruitment_applications_tenant ON public.recruitment_applications (tenant_id);
CREATE INDEX IF NOT EXISTS idx_recruitment_applications_contact ON public.recruitment_applications (tenant_id, requisition_id, contact_hash);

ALTER TABLE public.recruitment_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_applications_select_tenant" ON public.recruitment_applications;
CREATE POLICY "recruitment_applications_select_tenant" ON public.recruitment_applications
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_applications_insert_tenant" ON public.recruitment_applications;
CREATE POLICY "recruitment_applications_insert_tenant" ON public.recruitment_applications
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- recruitment_application_intents
-- ============================================================
CREATE TABLE IF NOT EXISTS public.recruitment_application_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('application.submit')),
  digest text NOT NULL CHECK (length(digest) = 64),
  application_id uuid NOT NULL,
  actor_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT recruitment_application_intents_tenant_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT recruitment_application_intents_application_scope FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.recruitment_applications (tenant_id, organization_id, id) ON DELETE RESTRICT
);

ALTER TABLE public.recruitment_application_intents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "recruitment_application_intents_select_tenant" ON public.recruitment_application_intents;
CREATE POLICY "recruitment_application_intents_select_tenant" ON public.recruitment_application_intents
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

DROP POLICY IF EXISTS "recruitment_application_intents_insert_tenant" ON public.recruitment_application_intents;
CREATE POLICY "recruitment_application_intents_insert_tenant" ON public.recruitment_application_intents
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
