-- BrightPath self-host database init prerequisite. This file is ours, not vendored (see volumes/VENDORED.md).
-- Mounted as /docker-entrypoint-initdb.d/init-scripts/99-aa-bp-selfhost.sql, so it runs before the vendored
-- 99-roles.sql.
--
-- Why: the vendored 99-roles.sql runs `ALTER USER supabase_functions_admin`. The supabase/postgres image creates
-- that role only inside a block that needs the pg_net schema, which this image does not have. So roles.sql
-- fails at line 7, and the image runs init scripts with ON_ERROR_STOP=1, which aborts the whole init. The
-- consequences on a clean first boot (2026-11-10): supabase_storage_admin never gets a password (storage fails
-- with 28P01), the image's migrations never run (GoTrue fails with "must be owner of function uid", 42501;
-- PostgREST has no graphql_public schema).
--
-- The role is created with the same attributes the image uses. Idempotent.

\set ON_ERROR_STOP on

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_functions_admin') THEN
    CREATE USER supabase_functions_admin NOINHERIT CREATEROLE LOGIN NOREPLICATION;
  END IF;
END
$$;
