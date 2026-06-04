-- Close a cross-tenant read bypass on public.policy_templates.
--
-- `policy_templates_read` used USING (true) for SELECT to the public role.
-- Because RLS policies for the same command are OR'd together, that permissive
-- policy overrode the org-scoped `policy_templates_select` and let any caller
-- read EVERY organization's templates — a tenant-isolation bypass (also flagged
-- by the advisor as multiple_permissive_policies for SELECT).
--
-- Fix:
--   1. Drop the permissive read policy.
--   2. Recreate the org-scoped read so it also exposes system templates
--      (organization_id IS NULL), which are global by design — organization_id
--      is nullable. Net result: a caller sees only their own organizations'
--      templates plus shared system templates, and nothing else.
DROP POLICY IF EXISTS policy_templates_read ON public.policy_templates;

-- TO authenticated: policy_templates is internal configuration; there is no
-- reason for anonymous callers to read even system templates.
DROP POLICY IF EXISTS policy_templates_select ON public.policy_templates;
CREATE POLICY policy_templates_select ON public.policy_templates
  FOR SELECT
  TO authenticated
  USING (
    organization_id IS NULL
    OR organization_id IN (
      SELECT org_users.organization_id
      FROM org_users
      WHERE org_users.user_id = (SELECT auth.uid())
    )
  );
