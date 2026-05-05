-- Migration: address Supabase advisor findings after the 2026-05-04 push.
--
-- The advisor surfaced (verified via `supabase db advisors --linked`):
--
-- 1. ERROR  rls_disabled_in_public on `_prisma_migrations`
--    Prisma's bookkeeping table sits in `public` and lacks RLS. Backend
--    talks to it via Prisma's connection (BYPASSRLS), so enabling RLS
--    deny-by-default is safe. End-users should never read it directly.
--
-- 2. WARN   function_search_path_mutable on `set_updated_at` and
--    `update_tenant_feature_overrides_updated_at`
--    These are SECURITY DEFINER trigger helpers; an unset search_path
--    would let a privileged caller name-shadow `now()` etc. Pin both
--    to `pg_catalog, public`.
--
-- 3. WARN   duplicate_index on `message_recipients` —
--    `idx_message_recipients_tenant` and
--    `idx_message_recipients_tenant_id` both index `(tenant_id)`.
--    Drop the `_id`-suffixed variant; project convention uses
--    `idx_<table>_<column>` without the redundant `_id`.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. RLS on _prisma_migrations
-- ---------------------------------------------------------------------------

ALTER TABLE public._prisma_migrations ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 2. Pin search_path on the two flagged trigger helpers
-- ---------------------------------------------------------------------------

ALTER FUNCTION public.set_updated_at()
  SET search_path = pg_catalog, public;

ALTER FUNCTION public.update_tenant_feature_overrides_updated_at()
  SET search_path = pg_catalog, public;

-- ---------------------------------------------------------------------------
-- 3. Drop the duplicate index on message_recipients
-- ---------------------------------------------------------------------------

DROP INDEX IF EXISTS public.idx_message_recipients_tenant_id;

COMMIT;
