-- Hermetic PostgreSQL-test fixture only (feature 23, BPA-LIBRARY real-database proof).
-- Supabase owns these cluster identities, the auth-schema primitives and the default
-- ACL in deployed environments; this disposable local server needs their minimal
-- contract before the reviewed migration ledger is replayed. Idempotent, so it can be
-- applied to a server that already carries the roles. Never run it against a shared or
-- remote database.

DO $roles$
DECLARE
  role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY[
    'anon', 'authenticated', 'service_role', 'authenticator',
    'supabase_auth_admin', 'supabase_storage_admin',
    'supabase_migrations', 'supabase_realtime'
  ] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', role_name);
    END IF;
  END LOOP;
END
$roles$;

-- The backend role: bypasses RLS, so only the explicit tenant and school predicates
-- and the table grants isolate it (CLAUDE.md rule 8).
ALTER ROLE service_role BYPASSRLS;

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- The platform default ACL: every new public table is granted ALL to the API roles.
-- The library migration must narrow it (REVOKE before GRANT), so replaying under it
-- is the realistic case.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
  LANGUAGE sql STABLE AS $$SELECT NULL::uuid$$;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb
  LANGUAGE sql STABLE AS $$SELECT '{}'::jsonb$$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text
  LANGUAGE sql STABLE AS $$SELECT NULL::text$$;
CREATE OR REPLACE FUNCTION auth.email() RETURNS text
  LANGUAGE sql STABLE AS $$SELECT NULL::text$$;

-- A disposable server runs at wal_level=replica; creating the publication then
-- only warns that nothing can subscribe, which is irrelevant to these proofs.
SET client_min_messages = error;
DO $publication$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;
END
$publication$;
RESET client_min_messages;
