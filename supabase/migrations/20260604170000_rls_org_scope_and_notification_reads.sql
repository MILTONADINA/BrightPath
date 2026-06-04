-- ============================================================================
-- RLS hardening (audit 2026-06-04 findings #12, #13, #25)
--   #12 org_users: admin policies were gated ONLY by is_org_admin() (global) —
--       an admin of ANY org could read/write membership rows for EVERY org.
--   #13 organization_billing_contacts: read+write gated only by
--       (is_org_admin() OR is_platform_admin()) with no org scope — billing PII
--       exposed cross-tenant.
--   #25 notifications_select: allowed tenant_id = get_user_tenant_id(), letting
--       ANY tenant member read EVERY notification in the tenant.
--
-- RESIDUAL (accepted, tracked): is_org_admin() is global (admin-anywhere). The
-- write policies below scope to organization_id IN user_org_ids(), so the blast
-- radius shrinks from "every org" to "orgs the caller is a member of" — but a
-- user who is an admin in org A and a plain member of org B can still write B's
-- org_users/billing rows. Fully closing this needs an is_org_admin_of(uuid)
-- helper (future). This migration is a strict improvement over the prior global
-- hole, not a complete closure.
-- ============================================================================

-- Helper: the org ids the caller is an ACTIVE member of. SECURITY DEFINER so it
-- bypasses RLS on org_users (no recursion when used inside org_users' own
-- policies). search_path pinned (advisor hygiene).
CREATE OR REPLACE FUNCTION public.user_org_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
  SELECT organization_id
  FROM public.org_users
  WHERE user_id = (SELECT auth.uid()) AND status = 'active';
$$;
-- Policy-internal helper: not exposed over PostgREST. RLS evaluation uses the
-- definer's privilege regardless of the caller's EXECUTE grant, so revoking it
-- from anon/authenticated keeps every policy working while removing the
-- /rest/v1/rpc/user_org_ids attack surface (matches 20260504200000).
REVOKE ALL ON FUNCTION public.user_org_ids() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.user_org_ids() FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- #12 org_users — scope every admin policy to the caller's own organizations.
-- (org_users_member SELECT — "see your own memberships" — is left intact.)
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS org_users_admin_select ON public.org_users;
CREATE POLICY org_users_admin_select ON public.org_users FOR SELECT
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_insert ON public.org_users;
CREATE POLICY org_users_admin_insert ON public.org_users FOR INSERT
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_update ON public.org_users;
CREATE POLICY org_users_admin_update ON public.org_users FOR UPDATE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  )
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_users_admin_delete ON public.org_users;
CREATE POLICY org_users_admin_delete ON public.org_users FOR DELETE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- #13 organization_billing_contacts — scope read+write to the caller's orgs.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS org_billing_contacts_read ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_read ON public.organization_billing_contacts FOR SELECT
  USING (
    organization_id IN (SELECT public.user_org_ids())
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_insert ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_insert ON public.organization_billing_contacts FOR INSERT
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_update ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_update ON public.organization_billing_contacts FOR UPDATE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  )
  WITH CHECK (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

DROP POLICY IF EXISTS org_billing_contacts_write_delete ON public.organization_billing_contacts;
CREATE POLICY org_billing_contacts_write_delete ON public.organization_billing_contacts FOR DELETE
  USING (
    (is_org_admin() AND organization_id IN (SELECT public.user_org_ids()))
    OR is_platform_admin()
  );

-- ---------------------------------------------------------------------------
-- #25 notifications — reads are per-recipient (or platform admin) only.
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications FOR SELECT
  USING (
    recipient_id = (SELECT auth.uid())
    OR is_platform_admin()
  );
