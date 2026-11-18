-- op-migchk (2026-11-18) grant sweep of every migration added since origin/dev.
-- INV-AUTHZ-028 (data plane): anon, authenticated and PUBLIC MUST hold no
-- table or column authority on application-owned public objects, and no
-- browser-applicable policy may remain as a latent allow path. The
-- containment migration 20260904220000 revoked every such grant and dropped
-- every browser policy; two later migrations re-opened them:
--   * 20261110124501_05_credential_column_quarantine re-granted column SELECT
--     on 19 public.users columns to authenticated (re-opens a revoked table);
--   * 20261110124530_transition_records granted table SELECT to authenticated
--     with browser SELECT policies (20261118160000 re-creates one of them).
-- Backend access is the NestJS service_role path (BYPASSRLS), which predicates
-- tenant_id and organization_id; the portal reads through the BFF.
--
-- Restore path: forward-only privilege change; no data is changed. Restoring
-- browser access would need a new migration and an approved release profile.
BEGIN;

-- Table-level REVOKE ALL also removes every column-level grant of the role.
-- users_tenant_iso (20260420120000) is FOR ALL to every role with a
-- platform-admin bypass; replace it by name so a chain that skipped the
-- containment keeps no latent cross-tenant path.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.users FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS users_tenant_iso ON public.users;
DROP POLICY IF EXISTS users_deny_direct ON public.users;
CREATE POLICY users_deny_direct ON public.users
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.transition_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.transition_records FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS transition_records_tenant_scope ON public.transition_records;
DROP POLICY IF EXISTS transition_records_school_select ON public.transition_records;
DROP POLICY IF EXISTS transition_records_deny_direct_insert ON public.transition_records;
DROP POLICY IF EXISTS transition_records_deny_direct_update ON public.transition_records;
DROP POLICY IF EXISTS transition_records_deny_direct_delete ON public.transition_records;
DROP POLICY IF EXISTS transition_records_deny_direct ON public.transition_records;
CREATE POLICY transition_records_deny_direct ON public.transition_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
