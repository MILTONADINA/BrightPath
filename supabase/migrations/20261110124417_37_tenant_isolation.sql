-- Feature 37 (BPA-TENANT-ISOLATION): audit search snapshots, support
-- elevations (disabled, LB-06-F09) and report projection versions.
--
-- All three tables are reachable only through the NestJS backend
-- (service_role). Client roles get an explicit deny-direct policy that states
-- both USING and WITH CHECK (FR-005). Every statement is static: no DO blocks,
-- no EXECUTE, no loops.
--
-- audit_search_snapshots: tenant-scoped for SCHOOL scope (tenant_id + ADR-006
--   leaf organization_id + school_id required, CHECK-enforced; a NULL
--   organization_id is never a wildcard), with a composite same-scope
--   organization FK. PLATFORM_CONTROL_PLANE snapshots belong to the global
--   operator and carry no tenant.
-- support_elevations: closed PLATFORM_CONTROL_PLANE catalogue class (no owning
--   tenant; target scope server-derived); append-only; no product operation
--   writes it in FIRST_SCHOOL_PORTAL_V1.
-- report_projection_versions: GLOBAL_REFERENCE catalogue of projection rule
--   versions; definitions only, never tenant data.
BEGIN;

CREATE TABLE IF NOT EXISTS public.audit_search_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  scope_kind varchar(32) NOT NULL,
  organization_id uuid,
  school_id uuid,
  principal_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  filter_digest varchar(64) NOT NULL,
  scope_digest varchar(64) NOT NULL,
  order_digest varchar(64) NOT NULL,
  as_of timestamptz(6) NOT NULL,
  expires_at timestamptz(6) NOT NULL,
  cohort_count integer NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT audit_search_snapshots_tenant_fk FOREIGN KEY (tenant_id)
    REFERENCES public.tenants (id) ON DELETE CASCADE,
  CONSTRAINT audit_search_snapshots_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT audit_search_snapshots_school_fk FOREIGN KEY (school_id)
    REFERENCES public.schools (id) ON DELETE CASCADE,
  CONSTRAINT audit_search_snapshots_scope_kind_check
    CHECK (scope_kind IN ('SCHOOL', 'PLATFORM_CONTROL_PLANE')),
  CONSTRAINT audit_search_snapshots_scope_columns_check CHECK (
    (scope_kind = 'SCHOOL' AND tenant_id IS NOT NULL AND organization_id IS NOT NULL AND school_id IS NOT NULL)
    OR (scope_kind = 'PLATFORM_CONTROL_PLANE' AND tenant_id IS NULL AND organization_id IS NULL AND school_id IS NULL)
  ),
  CONSTRAINT audit_search_snapshots_expiry_check CHECK (expires_at > as_of),
  CONSTRAINT audit_search_snapshots_cohort_check CHECK (cohort_count >= 0),
  CONSTRAINT audit_search_snapshots_principal_intent_key UNIQUE (principal_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_audit_search_snapshots_tenant_created
  ON public.audit_search_snapshots (tenant_id, created_at, id);
CREATE INDEX IF NOT EXISTS idx_audit_search_snapshots_expires_at
  ON public.audit_search_snapshots (expires_at);

ALTER TABLE public.audit_search_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_search_snapshots_deny_direct ON public.audit_search_snapshots;
CREATE POLICY audit_search_snapshots_deny_direct ON public.audit_search_snapshots
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.audit_search_snapshots FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.support_elevations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL,
  purpose text NOT NULL,
  target_tenant_id uuid NOT NULL,
  target_scope_kind varchar(16) NOT NULL,
  target_organization_id uuid,
  expires_at timestamptz(6) NOT NULL,
  approved_by uuid,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT support_elevations_tenant_fk FOREIGN KEY (target_tenant_id)
    REFERENCES public.tenants (id) ON DELETE CASCADE,
  CONSTRAINT support_elevations_org_fk FOREIGN KEY (target_organization_id, target_tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT support_elevations_scope_kind_check
    CHECK (target_scope_kind IN ('TENANT', 'SCHOOL')),
  CONSTRAINT support_elevations_school_target_check CHECK (
    (target_scope_kind = 'SCHOOL' AND target_organization_id IS NOT NULL)
    OR (target_scope_kind = 'TENANT' AND target_organization_id IS NULL)
  ),
  CONSTRAINT support_elevations_purpose_check CHECK (length(btrim(purpose)) > 0),
  CONSTRAINT support_elevations_approver_check
    CHECK (approved_by IS NULL OR approved_by <> operator_id)
);

CREATE INDEX IF NOT EXISTS idx_support_elevations_operator_expires
  ON public.support_elevations (operator_id, expires_at);

ALTER TABLE public.support_elevations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_elevations_deny_direct ON public.support_elevations;
CREATE POLICY support_elevations_deny_direct ON public.support_elevations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.support_elevations FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.report_projection_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  projection varchar(64) NOT NULL,
  version varchar(64) NOT NULL,
  rule_version varchar(64) NOT NULL,
  effective_from timestamptz(6) NOT NULL,
  created_at timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT report_projection_versions_projection_check
    CHECK (projection ~ '^[a-z][a-z0-9-]{1,63}$'),
  CONSTRAINT report_projection_versions_projection_version_key UNIQUE (projection, version)
);

CREATE INDEX IF NOT EXISTS idx_report_projection_versions_effective
  ON public.report_projection_versions (projection, effective_from DESC);

ALTER TABLE public.report_projection_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS report_projection_versions_deny_direct ON public.report_projection_versions;
CREATE POLICY report_projection_versions_deny_direct ON public.report_projection_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.report_projection_versions FROM anon, authenticated;

COMMIT;
