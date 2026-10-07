-- Hermetic PostgreSQL-test fixture only (ADR-005 BFF HTTP proof, gate [17]).
-- Supabase owns these cluster identities and auth-schema primitives in deployed
-- environments; this disposable local PostgreSQL 17 database needs their
-- minimal contract before replaying the applied migration ledger. Role creation
-- is idempotent because earlier proofs in the same owned cluster may already
-- have created them. Never run this against a shared or remote database.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    CREATE ROLE anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    CREATE ROLE service_role NOLOGIN BYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_migrations') THEN
    CREATE ROLE supabase_migrations NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_realtime') THEN
    CREATE ROLE supabase_realtime NOLOGIN;
  END IF;
END $$;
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
