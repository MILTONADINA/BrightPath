-- Security advisor 0028/0029: the signup SECURITY DEFINER functions were
-- executable by the anon AND authenticated roles via PostgREST /rest/v1/rpc/.
-- They are only ever invoked by the NestJS backend over its direct `postgres`
-- connection (the function OWNER) — the sole callers live in
-- backend/src/organization/organization-init.service.ts; no portal/edge client
-- calls them. Revoke EXECUTE from PUBLIC/anon/authenticated; the owner retains
-- EXECUTE via ownership, so signup keeps working while the public RPC surface is
-- closed. Re-running the security advisor after this shows 0 of these WARNs.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'create_tenant_for_signup',
        'create_profile_for_signup',
        'initialize_tenant_for_signup',
        'initialize_tenant_for_group_signup'
      )
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', r.sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM anon', r.sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM authenticated', r.sig);
  END LOOP;
END $$;
