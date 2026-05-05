-- Migration: drop over-permissive `_tenant_iso` policies that silently
-- override stricter per-command policies on platform-admin tables;
-- split `org_users_admin` FOR ALL into per-command for SELECT/{write}.
--
-- Same class of bug as the conversation_messages tighten (migration
-- 20260504220000): a permissive `_tenant_iso` (USING tenant OR
-- is_platform_admin) is OR'd with stricter per-command policies that
-- want to restrict writes to platform_admin only. The OR-combination
-- means tenant members can currently insert/update/delete platform
-- contract overrides and tenant feature overrides, which contradicts
-- the per-command policy intent.
--
-- Tables fixed:
--   contract_overrides         — admin-only writes intended; tenant
--                                members can read.
--   tenant_feature_overrides   — admin-only writes intended; tenant
--                                members can read their own tenant.
--   org_users                  — admin can do all; members can read
--                                themselves. Split admin FOR ALL to
--                                stop overlapping with member SELECT.
--
-- Effective access AFTER this migration:
--   contract_overrides:
--     SELECT: platform/super admin OR same-tenant user (via _select)
--     INSERT/UPDATE/DELETE: platform/super admin only (was: tenant
--                          members could too via _tenant_iso)
--   tenant_feature_overrides:
--     SELECT: platform admin OR same-tenant user
--     INSERT/UPDATE/DELETE: platform admin only (was: tenant members
--                          could too via _tenant_iso)
--   org_users:
--     SELECT: org admin / platform admin / self
--     INSERT/UPDATE/DELETE: org admin / platform admin only
--                          (semantics unchanged — just splits the
--                          policy attachment)
--
-- Backend uses Prisma over BYPASSRLS so direct API access remains
-- unaffected. CLAUDE.md rule #8 (three layers of tenant isolation)
-- requires the RLS layer to enforce the documented intent — this
-- closes that gap.

BEGIN;

-- contract_overrides: drop the over-broad FOR ALL policy.
DROP POLICY IF EXISTS contract_overrides_tenant_iso ON public.contract_overrides;

-- tenant_feature_overrides: drop the over-broad FOR ALL policy.
DROP POLICY IF EXISTS tenant_feature_overrides_tenant_iso ON public.tenant_feature_overrides;

-- org_users: split FOR ALL admin into per-command policies.
DROP POLICY IF EXISTS org_users_admin ON public.org_users;

CREATE POLICY org_users_admin_insert
  ON public.org_users
  AS PERMISSIVE
  FOR INSERT
  WITH CHECK (is_org_admin() OR is_platform_admin());

CREATE POLICY org_users_admin_update
  ON public.org_users
  AS PERMISSIVE
  FOR UPDATE
  USING (is_org_admin() OR is_platform_admin())
  WITH CHECK (is_org_admin() OR is_platform_admin());

CREATE POLICY org_users_admin_delete
  ON public.org_users
  AS PERMISSIVE
  FOR DELETE
  USING (is_org_admin() OR is_platform_admin());

-- Note: admin SELECT was previously implicit via FOR ALL. We add an
-- explicit `_admin_select` so org admins still see all rows in their
-- org (members would only see their own row through `_member`).
CREATE POLICY org_users_admin_select
  ON public.org_users
  AS PERMISSIVE
  FOR SELECT
  USING (is_org_admin() OR is_platform_admin());

-- Sanity check.
DO $$
DECLARE
  tbl text;
  cmds char[];
BEGIN
  FOREACH tbl IN ARRAY ARRAY['contract_overrides', 'tenant_feature_overrides', 'org_users']
  LOOP
    SELECT array_agg(DISTINCT polcmd) INTO cmds
      FROM pg_policy
     WHERE polrelid = ('public.' || tbl)::regclass;

    IF NOT ('a' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost INSERT-permitting policy', tbl;
    END IF;
    IF NOT ('w' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost UPDATE-permitting policy', tbl;
    END IF;
    IF NOT ('d' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost DELETE-permitting policy', tbl;
    END IF;
    IF NOT ('r' = ANY(cmds) OR '*' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % lost SELECT-permitting policy', tbl;
    END IF;
  END LOOP;
END
$$;

COMMIT;
