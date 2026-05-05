-- Migration: Enable RLS on the last 2 public tables that lacked it
--
-- After 20260419200000 enabled RLS on the 182 leftover tables, two more
-- crept in via newer migrations and were never protected:
--   - user_2fa  (user-owned: stores a user's TOTP secret + backup codes)
--   - user_invitations_v2  (tenant-scoped: pending invites by tenant)
--
-- Both contain sensitive data that must NOT leak across users. Enable
-- RLS with deny-by-default (no policies) — matching the pattern from
-- the 182-table batch. The backend already uses Prisma over a role
-- with BYPASSRLS, so all API paths keep working. Direct
-- `supabase.from('user_2fa')` calls from clients are blocked, which
-- is what we want.
--
-- Per-table policies for these will follow once we audit which read
-- paths (if any) legitimately need user-side Supabase access.
-- See memory/project_rls_gap_finding.md for the full audit.

BEGIN;

ALTER TABLE public.user_2fa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;

-- Sanity: confirm both tables now have rls enabled.
DO $$
DECLARE
  unprotected text[];
BEGIN
  SELECT array_agg(tablename ORDER BY tablename) INTO unprotected
    FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename IN ('user_2fa', 'user_invitations_v2')
     AND NOT EXISTS (
       SELECT 1 FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'
         AND c.relname = pg_tables.tablename
         AND c.relrowsecurity = true
     );

  IF unprotected IS NOT NULL AND array_length(unprotected, 1) > 0 THEN
    RAISE EXCEPTION 'RLS still disabled on: %', unprotected;
  END IF;

  RAISE NOTICE 'RLS now enabled on user_2fa and user_invitations_v2.';
END;
$$;

COMMIT;
