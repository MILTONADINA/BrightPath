-- Hermetic PostgreSQL-test fixture only. Supabase owns these cluster identities
-- and auth-schema primitives in deployed environments; this disposable local
-- PostgreSQL 17 cluster needs their minimal contract before replaying the
-- reviewed application migration ledger. Never run this against a shared or
-- remote database.

BEGIN;

DO $roles$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF to_regrole(r) IS NULL THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN', r);
    END IF;
  END LOOP;
END
$roles$;

CREATE ROLE supabase_migrations NOLOGIN;
CREATE ROLE supabase_realtime NOLOGIN;
CREATE ROLE supabase_auth_admin NOLOGIN;
CREATE ROLE supabase_storage_admin NOLOGIN;
ALTER ROLE service_role BYPASSRLS;

-- Supabase creates the extensions schema in every deployed project, and the
-- ledger installs btree_gist/pg_trgm into it (20261110124404, 20261118150000).
-- A plain PostgreSQL cluster must provide it before the replay.
CREATE SCHEMA IF NOT EXISTS extensions;

CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$SELECT NULL::uuid$$;
CREATE FUNCTION auth.jwt() RETURNS jsonb
LANGUAGE sql STABLE AS $$SELECT '{}'::jsonb$$;
CREATE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE AS $$SELECT NULL::text$$;
CREATE FUNCTION auth.email() RETURNS text
LANGUAGE sql STABLE AS $$SELECT NULL::text$$;

-- Minimal auth.users so the Supabase baseline's FKs resolve in this hermetic cluster.
CREATE TABLE auth.users (id uuid PRIMARY KEY);

GRANT USAGE ON SCHEMA auth TO supabase_auth_admin;
GRANT ALL ON auth.users TO supabase_auth_admin;
CREATE SCHEMA IF NOT EXISTS storage;
GRANT USAGE ON SCHEMA storage TO supabase_storage_admin;
CREATE SCHEMA IF NOT EXISTS realtime;

-- Provider-owned Storage contract (minimal columns migrations reference).
CREATE TABLE storage.buckets (
  id text PRIMARY KEY,
  name text NOT NULL,
  owner uuid,
  public boolean DEFAULT false,
  file_size_limit bigint,
  allowed_mime_types text[],
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE TABLE storage.objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id text REFERENCES storage.buckets (id),
  name text,
  owner uuid,
  metadata jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
ALTER TABLE storage.buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
GRANT ALL ON storage.buckets, storage.objects TO supabase_storage_admin;

CREATE PUBLICATION supabase_realtime;

COMMIT;
