-- Migration: Grant PostgREST roles SELECT/INSERT/UPDATE/DELETE on all
--            public tables, so the REST API can reach them.
-- Date: 2026-04-20
--
-- Problem
-- -------
-- Sampling the live Supabase PostgREST (/rest/v1/) against `service_role`
-- on 2026-04-20 returned 403 on ~95% of `public` tables (all the ones
-- created by the Prisma-generated baseline migration). Only a handful
-- that had targeted grants in later migrations returned 200.
--
-- Supabase expects three roles to be able to talk to tables:
--   - `service_role`: bypasses RLS; used by backend admin API
--   - `authenticated`: subject to RLS; used for logged-in PostgREST calls
--   - `anon`: subject to RLS; used for public endpoints
--
-- Prisma migrations don't add these grants automatically the way
-- Supabase's own CLI does, so every table created by
-- `20260117000000_baseline.sql` ended up ungranted. That made every
-- direct PostgREST call 403, regardless of whether the caller's JWT
-- was otherwise valid.
--
-- Safety
-- ------
-- Granting INSERT/UPDATE/DELETE to `authenticated` only lets them
-- *attempt* the operation — RLS policies still decide which rows they
-- can actually see or modify. As of 20260420120000 every `public` table
-- has both RLS enabled AND a policy attached (tenant-iso for most,
-- platform-global or user-owned for a handful). So after this migration
-- the effective access is still "only your tenant's rows", just now
-- over PostgREST in addition to Prisma.
--
-- Default privileges are also set so any *future* `CREATE TABLE` in the
-- public schema gets the same grants without needing another migration.

BEGIN;

-- Existing tables
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Future tables (belongs to whoever ran the baseline — typically `postgres`)
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO anon;

COMMIT;
