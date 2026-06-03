-- ============================================================================
-- Contract step (Q-3 step 7): drop legacy `school_id` columns from
-- profiles, user_invitations_v2, departments.
--
-- DRAFTED 2026-05-28, NOT YET APPLIED. Do not run until:
--   1. Backend deploy carrying the dual-write code is live on Render.
--      (Commits 57453761, 86d41339 are required — both already on main
--       but Render is suspended Q-1 so the deploy hasn't run.)
--   2. ≥ 48 hours of production traffic on the new code with zero
--      `school_id`-only reads in logs.
--   3. `scripts/check-supabase-advisor.mjs` baseline still passes.
--
-- This migration assumes the expand half (20260504170000) has applied and
-- backfilled `organization_id = school_id` on every row. Pre-flight asserts
-- that invariant before any DDL touches the columns.
--
-- After applying this migration, the Prisma schema must be patched in the
-- same backend deploy:
--   - `model profiles`         : remove `school_id` field, change
--                                 `organizations` relation to use
--                                 `organization_id`, drop `@@index([school_id])`.
--   - `model user_invitations_v2`: same.
--   - `model departments`       : remove `school_id` field
--                                 (no Prisma relation was declared).
-- See docs/LAUNCH_RUNBOOK.md §Q-3-step-7 for the exact diff + deploy order.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. Pre-flight: assert backfill is complete. Fail loudly if any row would
--    lose data by dropping school_id.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  unbackfilled_profiles    int;
  unbackfilled_invites     int;
  unbackfilled_depts       int;
  divergent_profiles       int;
  divergent_invites        int;
  divergent_depts          int;
BEGIN
  -- Rows where school_id is set but organization_id is null = expand backfill missed them.
  SELECT count(*) INTO unbackfilled_profiles
    FROM public.profiles
   WHERE school_id IS NOT NULL AND organization_id IS NULL;

  SELECT count(*) INTO unbackfilled_invites
    FROM public.user_invitations_v2
   WHERE school_id IS NOT NULL AND organization_id IS NULL;

  SELECT count(*) INTO unbackfilled_depts
    FROM public.departments
   WHERE school_id IS NOT NULL AND organization_id IS NULL;

  -- Rows where both columns are set but disagree = post-expand write drift.
  -- (The dual-write code in commits 57453761/86d41339 keeps them in sync, but
  -- if it regressed at any point this catches it.)
  SELECT count(*) INTO divergent_profiles
    FROM public.profiles
   WHERE school_id IS NOT NULL
     AND organization_id IS NOT NULL
     AND school_id <> organization_id;

  SELECT count(*) INTO divergent_invites
    FROM public.user_invitations_v2
   WHERE school_id IS NOT NULL
     AND organization_id IS NOT NULL
     AND school_id <> organization_id;

  SELECT count(*) INTO divergent_depts
    FROM public.departments
   WHERE school_id IS NOT NULL
     AND organization_id IS NOT NULL
     AND school_id <> organization_id;

  IF unbackfilled_profiles > 0 OR unbackfilled_invites > 0 OR unbackfilled_depts > 0 THEN
    RAISE EXCEPTION
      'Backfill incomplete — refusing to drop school_id. Unbackfilled rows: profiles=%, user_invitations_v2=%, departments=%. Re-run 20260504170000 first.',
      unbackfilled_profiles, unbackfilled_invites, unbackfilled_depts;
  END IF;

  IF divergent_profiles > 0 OR divergent_invites > 0 OR divergent_depts > 0 THEN
    RAISE EXCEPTION
      'Divergent rows where school_id != organization_id — refusing to drop. profiles=%, user_invitations_v2=%, departments=%. Investigate dual-write drift.',
      divergent_profiles, divergent_invites, divergent_depts;
  END IF;

  RAISE NOTICE 'Pre-flight OK: backfill complete, no drift.';
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles
--    FK:    profiles_school_id_fkey (from baseline 20260117000000)
--    Index: idx_profiles_school
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_school_id_fkey;

DROP INDEX IF EXISTS public.idx_profiles_school;

ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS school_id;

-- ----------------------------------------------------------------------------
-- 2. user_invitations_v2
--    FK:    user_invitations_v2_school_id_fkey
--    Index: idx_user_invitations_v2_school_id_fk
-- ----------------------------------------------------------------------------

ALTER TABLE public.user_invitations_v2
  DROP CONSTRAINT IF EXISTS user_invitations_v2_school_id_fkey;

DROP INDEX IF EXISTS public.idx_user_invitations_v2_school_id_fk;

ALTER TABLE public.user_invitations_v2
  DROP COLUMN IF EXISTS school_id;

-- ----------------------------------------------------------------------------
-- 3. departments
--    No FK ever existed on departments.school_id (confirmed via grep of
--    baseline migration). No index either. Just the column.
-- ----------------------------------------------------------------------------

ALTER TABLE public.departments
  DROP COLUMN IF EXISTS school_id;

-- ----------------------------------------------------------------------------
-- 4. Post-flight: confirm the columns are gone and the organization_id
--    columns are still intact with their FKs/indexes.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  still_has_school_col int;
  missing_org_col      int;
BEGIN
  SELECT count(*) INTO still_has_school_col
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND column_name = 'school_id'
     AND table_name IN ('profiles', 'user_invitations_v2', 'departments');

  SELECT 3 - count(*) INTO missing_org_col
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND column_name = 'organization_id'
     AND table_name IN ('profiles', 'user_invitations_v2', 'departments');

  IF still_has_school_col > 0 THEN
    RAISE EXCEPTION 'school_id still exists on % table(s) after drop.', still_has_school_col;
  END IF;

  IF missing_org_col > 0 THEN
    RAISE EXCEPTION 'organization_id is missing on % table(s) — expand migration regressed.', missing_org_col;
  END IF;

  RAISE NOTICE 'Contract OK: 0 lingering school_id columns, 3/3 organization_id columns present.';
END;
$$;

COMMIT;
