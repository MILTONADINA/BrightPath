-- op-migchk (2026-11-18): integration_settings holds OAuth token ciphertext
-- (20261110124438_73_provider_custody). Its four 20260404000002 policies were
-- applicable to every role (TO public) and each carried a platform-admin
-- bypass (`tenant_id = get_user_tenant_id() OR is_platform_admin()`).
-- 20260904220000 drops them in a chain that applies it, but no migration
-- names them, so an environment that skipped the containment keeps a browser
-- write path with a cross-tenant bypass. Replace them, by name, with the
-- deny-direct pattern of 20261118160000: RLS on, one constant-false policy for
-- the client roles, and no PUBLIC/anon/authenticated privilege. Only the
-- NestJS service_role path (BYPASSRLS, tenant-predicated) reaches the table;
-- the store-integration-credentials Edge Function uses the service role.
-- INV-AUTHZ-028, INV-TENANCY-010.
--
-- Restore path: forward-only policy/privilege change; no data is changed.
BEGIN;

ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "integration_settings_select_tenant" ON public.integration_settings;
DROP POLICY IF EXISTS "integration_settings_insert_tenant" ON public.integration_settings;
DROP POLICY IF EXISTS "integration_settings_update_tenant" ON public.integration_settings;
DROP POLICY IF EXISTS "integration_settings_delete_tenant" ON public.integration_settings;

DROP POLICY IF EXISTS integration_settings_deny_direct ON public.integration_settings;
CREATE POLICY integration_settings_deny_direct ON public.integration_settings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON TABLE public.integration_settings FROM PUBLIC, anon, authenticated;

COMMIT;
