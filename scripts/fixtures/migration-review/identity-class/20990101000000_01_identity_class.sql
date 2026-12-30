-- Fixture: IDENTITY_CONTROL_PLANE tables (feature 14 FR-014, CTO decision
-- 2026-11-27). Only fixture_identity_clean passes: RLS on, its one policy for
-- anon/authenticated admits no row, and every client privilege is revoked.
-- Expected: the policy, grant, RLS-off and never-revoked tables are
-- IDENTITY_CLASS_EXPOSED (RLS off is also RLS_DISABLED); the undeclared table
-- and the declared table that the allowlist does not list are SCOPE_INVALID;
-- a declared table with tenant_id is SCOPE_INVALID (CLOSED_CLASS_WITH_TENANT_ID).
--
--   fixture_identity_clean      IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--   fixture_identity_policy     IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--   fixture_identity_grant      IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--   fixture_identity_rls_off    IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--   fixture_identity_unrevoked  IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--   fixture_identity_unlisted   IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--   fixture_identity_tenant     IDENTITY_CONTROL_PLANE  owner: identity (fixture)
--
-- Restore path: additive; the down path drops the tables.

CREATE TABLE public.fixture_identity_clean (id uuid PRIMARY KEY, digest text NOT NULL);
ALTER TABLE public.fixture_identity_clean ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_identity_clean FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.fixture_identity_clean TO service_role;
CREATE POLICY fixture_identity_clean_deny_direct ON public.fixture_identity_clean
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_identity_policy (id uuid PRIMARY KEY);
ALTER TABLE public.fixture_identity_policy ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_identity_policy FROM PUBLIC, anon, authenticated;
CREATE POLICY fixture_identity_policy_read ON public.fixture_identity_policy
  FOR SELECT TO authenticated USING (id IS NOT NULL);

CREATE TABLE public.fixture_identity_grant (id uuid PRIMARY KEY);
ALTER TABLE public.fixture_identity_grant ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_identity_grant FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.fixture_identity_grant TO anon;
CREATE POLICY fixture_identity_grant_deny_direct ON public.fixture_identity_grant
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_identity_rls_off (id uuid PRIMARY KEY);
REVOKE ALL ON public.fixture_identity_rls_off FROM PUBLIC, anon, authenticated;
CREATE POLICY fixture_identity_rls_off_deny_direct ON public.fixture_identity_rls_off
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_identity_unrevoked (id uuid PRIMARY KEY);
ALTER TABLE public.fixture_identity_unrevoked ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_identity_unrevoked_deny_direct ON public.fixture_identity_unrevoked
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_identity_unlisted (id uuid PRIMARY KEY);
ALTER TABLE public.fixture_identity_unlisted ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_identity_unlisted FROM PUBLIC, anon, authenticated;
CREATE POLICY fixture_identity_unlisted_deny_direct ON public.fixture_identity_unlisted
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_identity_tenant (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX idx_fixture_identity_tenant ON public.fixture_identity_tenant (tenant_id);
ALTER TABLE public.fixture_identity_tenant ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_identity_tenant FROM PUBLIC, anon, authenticated;
CREATE POLICY fixture_identity_tenant_deny_direct ON public.fixture_identity_tenant
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_identity_undeclared (id uuid PRIMARY KEY);
ALTER TABLE public.fixture_identity_undeclared ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fixture_identity_undeclared FROM PUBLIC, anon, authenticated;
CREATE POLICY fixture_identity_undeclared_deny_direct ON public.fixture_identity_undeclared
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
