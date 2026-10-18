-- Hermetic PostgreSQL-test fixture only. Supabase owns these cluster identities
-- and auth-schema primitives in deployed environments; this disposable local
-- PostgreSQL 17 cluster needs their minimal contract before replaying the
-- reviewed application migration ledger. Never run this against a shared or
-- remote database.

BEGIN;

CREATE ROLE supabase_migrations NOLOGIN;
CREATE ROLE supabase_realtime NOLOGIN;
ALTER ROLE service_role BYPASSRLS;

CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$SELECT NULL::uuid$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb
LANGUAGE sql STABLE AS $$SELECT '{}'::jsonb$$;
CREATE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE AS $$SELECT NULL::text$$;
CREATE FUNCTION auth.email() RETURNS text
LANGUAGE sql STABLE AS $$SELECT NULL::text$$;

CREATE PUBLICATION supabase_realtime;

COMMIT;
