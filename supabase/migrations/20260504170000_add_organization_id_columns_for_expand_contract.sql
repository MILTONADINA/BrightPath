-- ============================================================================
-- Expand step: introduce `organization_id` columns alongside misnamed
-- `school_id` columns on `profiles`, `user_invitations_v2`, `departments`.
--
-- Rationale: these three columns FK to `organizations(id)` despite the
-- legacy column name `school_id` (same naming bug we already fixed for
-- `user_roles` in 20260504000001). Unlike that fix, these three columns
-- are returned in the API responses Portal + Flutter consume, so a hard
-- rename is a breaking change.
--
-- This migration is the **expand** half of the expand-contract pattern:
--   1. Add `organization_id` column (nullable initially).
--   2. Backfill `organization_id = school_id` for every existing row.
--   3. Add a matching FK constraint on `organization_id`.
--   4. Add an index mirroring the old `idx_*_school` index.
--
-- The `school_id` column stays in place with all its existing data and
-- relations. Step 5 (DTO/API code emitting both fields) lands in the
-- backend on the same deploy. Steps 6 (client switch to organization_id)
-- and 7 (drop school_id) are follow-ups in their own migrations.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. profiles.organization_id
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.profiles
   SET organization_id = school_id
 WHERE organization_id IS NULL
   AND school_id IS NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_organization_id_fkey;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_profiles_organization
  ON public.profiles(organization_id);

-- ----------------------------------------------------------------------------
-- 2. user_invitations_v2.organization_id
-- ----------------------------------------------------------------------------

ALTER TABLE public.user_invitations_v2
  ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.user_invitations_v2
   SET organization_id = school_id
 WHERE organization_id IS NULL
   AND school_id IS NOT NULL;

ALTER TABLE public.user_invitations_v2
  DROP CONSTRAINT IF EXISTS user_invitations_v2_organization_id_fkey;

ALTER TABLE public.user_invitations_v2
  ADD CONSTRAINT user_invitations_v2_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_organization_id_fk
  ON public.user_invitations_v2(organization_id);

-- ----------------------------------------------------------------------------
-- 3. departments.organization_id
--    (departments.school_id has no FK in the live schema today — the
--     Prisma model has `school_id String?` with no @relation. We add the
--     column AND the FK in one shot since we know it should reference
--     organizations.)
-- ----------------------------------------------------------------------------

ALTER TABLE public.departments
  ADD COLUMN IF NOT EXISTS organization_id uuid;

UPDATE public.departments
   SET organization_id = school_id
 WHERE organization_id IS NULL
   AND school_id IS NOT NULL;

ALTER TABLE public.departments
  DROP CONSTRAINT IF EXISTS departments_organization_id_fkey;

ALTER TABLE public.departments
  ADD CONSTRAINT departments_organization_id_fkey
  FOREIGN KEY (organization_id) REFERENCES public.organizations(id)
  ON DELETE SET NULL ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_departments_organization
  ON public.departments(organization_id);

-- ----------------------------------------------------------------------------
-- 4. Sanity-check: orphan rows (organization_id pointing at a non-existent
--    organization) would block the FK creation above. We expect zero, but
--    if the assertion ever fails, investigate manually before re-running.
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  orphan_profiles  int;
  orphan_invites   int;
  orphan_depts     int;
BEGIN
  SELECT count(*) INTO orphan_profiles
    FROM public.profiles p
   WHERE p.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = p.organization_id);

  SELECT count(*) INTO orphan_invites
    FROM public.user_invitations_v2 i
   WHERE i.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = i.organization_id);

  SELECT count(*) INTO orphan_depts
    FROM public.departments d
   WHERE d.organization_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM public.organizations o WHERE o.id = d.organization_id);

  IF orphan_profiles > 0 OR orphan_invites > 0 OR orphan_depts > 0 THEN
    RAISE EXCEPTION
      'Orphan rows after backfill — profiles=%, user_invitations_v2=%, departments=%',
      orphan_profiles, orphan_invites, orphan_depts;
  END IF;

  RAISE NOTICE 'Backfill OK: profiles, user_invitations_v2, departments — 0 orphans.';
END;
$$;

COMMIT;
