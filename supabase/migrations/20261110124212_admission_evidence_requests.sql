-- BP-APPLICATION-EVIDENCE-REQUEST-001 / FR-002 (features/feature-04-admissions.md).
-- A versioned request for necessary application evidence. Tenant and school
-- leaf scope (ADR-006) is carried on every table; composite foreign keys keep
-- each child in the same tenant and school as its parent. service_role (the
-- backend Prisma client) bypasses RLS, so the backend predicate on every query
-- is the isolation boundary and RLS protects non-bypass roles only.
--
-- admission_applications is the minimal parent a request cites. The full
-- application aggregate (FR-001) is owned by a later row; this table carries
-- only id, scope, state and version.
--
-- admission_policy_versions holds the approved admissions criteria. No default
-- row exists: until a school configures an EVIDENCE_CRITERIA version, an
-- evidence request refuses with a coded error (LB-07 pattern).

CREATE TABLE IF NOT EXISTS public.admission_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  state varchar(40) NOT NULL DEFAULT 'SUBMITTED'
    CHECK (state IN ('SUBMITTED', 'UNDER_REVIEW', 'DECIDED', 'OFFERED', 'ACCEPTED', 'DECLINED', 'WITHDRAWN', 'EXPIRED')),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS idx_admission_applications_scope
  ON public.admission_applications (tenant_id, organization_id);

ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_applications_select_tenant" ON public.admission_applications
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_applications_insert_tenant" ON public.admission_applications
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_applications_update_tenant" ON public.admission_applications
  FOR UPDATE USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.admission_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  policy_kind varchar(40) NOT NULL CHECK (policy_kind IN ('EVIDENCE_CRITERIA', 'OFFER_TERMS')),
  version integer NOT NULL CHECK (version >= 1),
  allowed_evidence_purposes text[] NOT NULL DEFAULT '{}',
  deadline_policy_ref varchar(120) NOT NULL,
  terms_version varchar(60),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (policy_kind <> 'OFFER_TERMS' OR terms_version IS NOT NULL),
  UNIQUE (tenant_id, organization_id, policy_kind, version),
  UNIQUE (tenant_id, organization_id, id)
);

ALTER TABLE public.admission_policy_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_policy_versions_select_tenant" ON public.admission_policy_versions
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_policy_versions_insert_tenant" ON public.admission_policy_versions
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE TABLE IF NOT EXISTS public.admission_evidence_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  application_id uuid NOT NULL,
  policy_version_id uuid NOT NULL,
  purpose varchar(80) NOT NULL CHECK (length(purpose) > 0),
  deadline_policy_ref varchar(120) NOT NULL,
  -- Delivery of the request notice is separate from any verification of the
  -- evidence it asks for; this table has no verification column by design.
  delivery_state varchar(20) NOT NULL DEFAULT 'PENDING'
    CHECK (delivery_state IN ('PENDING', 'DELIVERED', 'FAILED')),
  intent_id varchar(120) NOT NULL CHECK (length(intent_id) > 0),
  requested_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, intent_id),
  FOREIGN KEY (tenant_id, organization_id, application_id)
    REFERENCES public.admission_applications (tenant_id, organization_id, id) ON DELETE RESTRICT,
  FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.admission_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_admission_evidence_requests_application
  ON public.admission_evidence_requests (tenant_id, organization_id, application_id);

ALTER TABLE public.admission_evidence_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "admission_evidence_requests_select_tenant" ON public.admission_evidence_requests
  FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

CREATE POLICY "admission_evidence_requests_insert_tenant" ON public.admission_evidence_requests
  FOR INSERT WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
