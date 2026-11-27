-- OWNER-GRANT-001 Option A (decided 2026-11-17): the five first-school roles
-- live in the ONE FEATURE-30 grant store (public.access_grants); no second
-- grant table is created. This migration:
--   1. adds a closed `role` column (platform_operator, school_administrator,
--      teacher, finance_preparer, finance_approver); a role row's authority is
--      the backend's closed role catalogue, never the label itself;
--   2. adds the closed PLATFORM scope class for the BrightPath platform
--      operator (ADR-006 item 5: a separately closed control-plane class). A
--      PLATFORM row carries no tenant and no school; SCHOOL rows still need
--      both (tenant_id plus the ADR-006 leaf organization_id);
--   3. creates access_grant_revocations: a revoke is a NEW append-only fact,
--      one per grant. The grant row itself is never rewritten or deleted.
-- Backend-only: RLS on, a deny-all policy and no grants to anon/authenticated.
-- Restore path: forward recovery only. The new role column and revocation fact
--   table are additive; roll back in a new migration by dropping
--   access_grant_revocations and the role column; no grant row is deleted.
BEGIN;

ALTER TABLE public.access_grants
  ADD COLUMN IF NOT EXISTS role varchar(32);

ALTER TABLE public.access_grants
  ALTER COLUMN tenant_id DROP NOT NULL;

ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_scope_kind_check;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_scope_kind_check
  CHECK (scope_kind IN ('SCHOOL', 'TENANT', 'PLATFORM'));

ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_scope_shape;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_scope_shape CHECK (
    (scope_kind = 'SCHOOL' AND tenant_id IS NOT NULL AND organization_id IS NOT NULL)
    OR (scope_kind = 'TENANT' AND tenant_id IS NOT NULL AND organization_id IS NULL)
    OR (scope_kind = 'PLATFORM' AND tenant_id IS NULL AND organization_id IS NULL
        AND role = 'platform_operator')
  );

ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_role_closed;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_role_closed CHECK (
    role IS NULL OR role IN (
      'platform_operator',
      'school_administrator',
      'teacher',
      'finance_preparer',
      'finance_approver'
    )
  );

-- platform_operator is PLATFORM-only; every other role is SCHOOL-only.
ALTER TABLE public.access_grants
  DROP CONSTRAINT IF EXISTS access_grants_role_scope;
ALTER TABLE public.access_grants
  ADD CONSTRAINT access_grants_role_scope CHECK (
    role IS NULL
    OR (role = 'platform_operator' AND scope_kind = 'PLATFORM')
    OR (role <> 'platform_operator' AND scope_kind = 'SCHOOL')
  );

CREATE INDEX IF NOT EXISTS idx_access_grants_role_lookup
  ON public.access_grants (tenant_id, organization_id, principal_id, role)
  WHERE role IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_access_grants_platform_role
  ON public.access_grants (principal_id, role)
  WHERE scope_kind = 'PLATFORM';

-- Composite key so a revocation can only name a grant of its own tenant.
CREATE UNIQUE INDEX IF NOT EXISTS access_grants_id_tenant_key
  ON public.access_grants (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.access_grant_revocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  grant_id uuid NOT NULL,
  revoked_by uuid NOT NULL,
  revoked_at timestamptz NOT NULL,
  intent_id uuid NOT NULL,
  request_digest varchar(64) NOT NULL,
  reason varchar(500),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT access_grant_revocations_grant_fk
    FOREIGN KEY (grant_id, tenant_id)
    REFERENCES public.access_grants (id, tenant_id) ON DELETE RESTRICT
);

-- One revocation fact per grant; one outcome per revoke intent.
CREATE UNIQUE INDEX IF NOT EXISTS access_grant_revocations_grant_key
  ON public.access_grant_revocations (grant_id);
CREATE UNIQUE INDEX IF NOT EXISTS access_grant_revocations_tenant_intent_key
  ON public.access_grant_revocations (tenant_id, intent_id);
CREATE INDEX IF NOT EXISTS idx_access_grant_revocations_scope
  ON public.access_grant_revocations (tenant_id, organization_id);

CREATE OR REPLACE FUNCTION public.access_grant_revocations_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'access_grant_revocations rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS access_grant_revocations_append_only_guard
  ON public.access_grant_revocations;
CREATE TRIGGER access_grant_revocations_append_only_guard
  BEFORE UPDATE OR DELETE ON public.access_grant_revocations
  FOR EACH ROW EXECUTE FUNCTION public.access_grant_revocations_append_only();

REVOKE ALL ON FUNCTION public.access_grant_revocations_append_only()
  FROM PUBLIC, anon, authenticated;

ALTER TABLE public.access_grant_revocations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS access_grant_revocations_deny_direct
  ON public.access_grant_revocations;
CREATE POLICY access_grant_revocations_deny_direct
  ON public.access_grant_revocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.access_grant_revocations FROM anon, authenticated;

COMMIT;
