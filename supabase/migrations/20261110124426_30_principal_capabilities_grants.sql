-- FEATURE-30 principal capabilities (BPA-PRINCIPAL-CAPABILITIES): effective-dated,
-- scoped grants of catalogued operations, their append-only transition events,
-- notification delivery facts (separate from grant state), school-named duty
-- conflicts, custom role compositions and scheduled exit fences. Expand step 1
-- of the spec migration order: added beside user_roles, nothing reads it for
-- enforcement yet, and no user_roles row is backfilled (the reviewed mapping is
-- an open owner decision). Every table carries tenant_id; school-scoped rows
-- carry the ADR-006 leaf organization_id, and a NULL organization_id is only
-- allowed for an explicit TENANT-scope grant. Backend-only (service_role
-- bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  scope_kind varchar(16) NOT NULL CHECK (scope_kind IN ('SCHOOL', 'TENANT')),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL,
  operations text[] NOT NULL CHECK (cardinality(operations) BETWEEN 1 AND 50),
  purposes text[] NOT NULL DEFAULT '{}',
  forbidden_purposes text[] NOT NULL DEFAULT '{}',
  delegable boolean NOT NULL DEFAULT false,
  mfa_condition varchar(16) NOT NULL DEFAULT 'NONE' CHECK (mfa_condition IN ('NONE', 'REQUIRED')),
  effective_from timestamptz NOT NULL,
  effective_to timestamptz,
  status varchar(16) NOT NULL CHECK (status IN ('ACTIVE', 'REVOKED', 'SUPERSEDED')),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  parent_grant_id uuid REFERENCES public.access_grants(id) ON DELETE RESTRICT,
  granted_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  grant_key varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_grants_scope_shape CHECK (
    (scope_kind = 'SCHOOL' AND organization_id IS NOT NULL)
    OR (scope_kind = 'TENANT' AND organization_id IS NULL)
  ),
  CONSTRAINT access_grants_window CHECK (effective_to IS NULL OR effective_to > effective_from OR status <> 'ACTIVE'),
  CONSTRAINT access_grants_not_self_granted CHECK (principal_id <> granted_by)
);

CREATE UNIQUE INDEX IF NOT EXISTS access_grants_tenant_intent_key
  ON public.access_grants (tenant_id, intent_id);
-- Concurrent identical grants: at most one ACTIVE row per principal and grant key.
CREATE UNIQUE INDEX IF NOT EXISTS access_grants_active_identical_key
  ON public.access_grants (tenant_id, principal_id, grant_key) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_access_grants_principal_window
  ON public.access_grants (tenant_id, principal_id, status, effective_from);
CREATE INDEX IF NOT EXISTS idx_access_grants_org_keyset
  ON public.access_grants (tenant_id, organization_id, id);

CREATE TABLE IF NOT EXISTS public.access_grant_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  grant_id uuid NOT NULL REFERENCES public.access_grants(id) ON DELETE RESTRICT,
  kind varchar(16) NOT NULL CHECK (kind IN ('ISSUED', 'NARROWED', 'REVOKED', 'REINSTATED')),
  from_version integer,
  to_version integer NOT NULL,
  effective_at timestamptz NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS access_grant_events_tenant_intent_key
  ON public.access_grant_events (tenant_id, intent_id);
CREATE INDEX IF NOT EXISTS idx_access_grant_events_grant
  ON public.access_grant_events (tenant_id, grant_id);

CREATE OR REPLACE FUNCTION public.access_grant_events_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'access_grant_events rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS access_grant_events_append_only_guard ON public.access_grant_events;
CREATE TRIGGER access_grant_events_append_only_guard
  BEFORE UPDATE OR DELETE ON public.access_grant_events
  FOR EACH ROW EXECUTE FUNCTION public.access_grant_events_append_only();

CREATE TABLE IF NOT EXISTS public.access_grant_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  grant_id uuid NOT NULL REFERENCES public.access_grants(id) ON DELETE CASCADE,
  channel varchar(32) NOT NULL,
  state varchar(16) NOT NULL CHECK (state IN ('PENDING', 'SENT', 'FAILED')),
  failure_code varchar(64),
  attempted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_access_grant_deliveries_grant
  ON public.access_grant_deliveries (tenant_id, grant_id);

CREATE TABLE IF NOT EXISTS public.access_duty_conflicts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  operation_a varchar(100) NOT NULL,
  operation_b varchar(100) NOT NULL CHECK (operation_b <> operation_a),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_access_duty_conflicts_scope
  ON public.access_duty_conflicts (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.access_custom_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name varchar(100) NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
  components jsonb NOT NULL CHECK (jsonb_typeof(components) = 'array'),
  operations text[] NOT NULL,
  forbidden_purposes text[] NOT NULL DEFAULT '{}',
  created_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS access_custom_roles_tenant_intent_key
  ON public.access_custom_roles (tenant_id, intent_id);

CREATE TABLE IF NOT EXISTS public.access_exit_fences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  principal_id uuid NOT NULL,
  effective_at timestamptz NOT NULL,
  status varchar(16) NOT NULL CHECK (status IN ('SCHEDULED', 'FENCED', 'ATTENTION')),
  created_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_exit_fences_not_self CHECK (principal_id <> created_by)
);

CREATE UNIQUE INDEX IF NOT EXISTS access_exit_fences_tenant_intent_key
  ON public.access_exit_fences (tenant_id, intent_id);
CREATE INDEX IF NOT EXISTS idx_access_exit_fences_due
  ON public.access_exit_fences (status, effective_at);

CREATE TABLE IF NOT EXISTS public.access_exit_work_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  fence_id uuid NOT NULL REFERENCES public.access_exit_fences(id) ON DELETE CASCADE,
  kind varchar(32) NOT NULL CHECK (kind IN ('GRANTS', 'SESSIONS', 'ASSETS', 'HANDOVER', 'RETENTION', 'PAYROLL_RECOVERY')),
  state varchar(16) NOT NULL CHECK (state IN ('PENDING', 'DONE', 'FAILED', 'PRESERVED', 'OPEN_ELSEWHERE')),
  detail varchar(100),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS access_exit_work_items_fence_kind_key
  ON public.access_exit_work_items (fence_id, kind);
CREATE INDEX IF NOT EXISTS idx_access_exit_work_items_scope
  ON public.access_exit_work_items (tenant_id, organization_id, fence_id);

ALTER TABLE public.access_grants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_grants_deny_direct ON public.access_grants;
CREATE POLICY access_grants_deny_direct ON public.access_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_grants FROM anon, authenticated;

ALTER TABLE public.access_grant_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_grant_events_deny_direct ON public.access_grant_events;
CREATE POLICY access_grant_events_deny_direct ON public.access_grant_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_grant_events FROM anon, authenticated;

ALTER TABLE public.access_grant_deliveries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_grant_deliveries_deny_direct ON public.access_grant_deliveries;
CREATE POLICY access_grant_deliveries_deny_direct ON public.access_grant_deliveries
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_grant_deliveries FROM anon, authenticated;

ALTER TABLE public.access_duty_conflicts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_duty_conflicts_deny_direct ON public.access_duty_conflicts;
CREATE POLICY access_duty_conflicts_deny_direct ON public.access_duty_conflicts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_duty_conflicts FROM anon, authenticated;

ALTER TABLE public.access_custom_roles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_custom_roles_deny_direct ON public.access_custom_roles;
CREATE POLICY access_custom_roles_deny_direct ON public.access_custom_roles
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_custom_roles FROM anon, authenticated;

ALTER TABLE public.access_exit_fences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_exit_fences_deny_direct ON public.access_exit_fences;
CREATE POLICY access_exit_fences_deny_direct ON public.access_exit_fences
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_exit_fences FROM anon, authenticated;

ALTER TABLE public.access_exit_work_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_exit_work_items_deny_direct ON public.access_exit_work_items;
CREATE POLICY access_exit_work_items_deny_direct ON public.access_exit_work_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_exit_work_items FROM anon, authenticated;

COMMIT;
