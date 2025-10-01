-- Only vendors can create tenants (during principal transfer or manual creation)
-- Regular signups go through the initialize_tenant_for_signup function which bypasses RLS
DROP POLICY IF EXISTS "Vendors create tenants" ON tenants;

CREATE POLICY "Vendors create tenants"
  ON tenants
  FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'vendor'::app_role));

COMMENT ON POLICY "Vendors create tenants" ON tenants IS 'Only vendors can create tenants directly. Regular users signup via initialize_tenant_for_signup function';