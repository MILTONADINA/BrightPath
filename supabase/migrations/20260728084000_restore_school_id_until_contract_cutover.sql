-- Keep the database compatible with the deployed Prisma contract until the
-- application has completed the school_id -> organization_id cutover.
--
-- 20260528000001 can pass its data-only preflight while the backend still
-- selects and writes school_id. Recreating the legacy columns under a new
-- forward version makes a queued or already-applied contract migration safe
-- without rewriting its migration-history entry.

BEGIN;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS school_id uuid;

ALTER TABLE public.user_invitations_v2
  ADD COLUMN IF NOT EXISTS school_id uuid;

ALTER TABLE public.departments
  ADD COLUMN IF NOT EXISTS school_id uuid;

-- After the earlier DROP, organization_id is the only lossless source for the
-- compatibility fields. Existing non-null legacy values remain authoritative.
UPDATE public.profiles
   SET school_id = organization_id
 WHERE school_id IS NULL
   AND organization_id IS NOT NULL;

UPDATE public.user_invitations_v2
   SET school_id = organization_id
 WHERE school_id IS NULL
   AND organization_id IS NOT NULL;

UPDATE public.departments
   SET school_id = organization_id
 WHERE school_id IS NULL
   AND organization_id IS NOT NULL;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_school_id_fkey;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES public.organizations(id)
  ON DELETE SET NULL ON UPDATE NO ACTION;

ALTER TABLE public.user_invitations_v2
  DROP CONSTRAINT IF EXISTS user_invitations_v2_school_id_fkey;

ALTER TABLE public.user_invitations_v2
  ADD CONSTRAINT user_invitations_v2_school_id_fkey
  FOREIGN KEY (school_id) REFERENCES public.organizations(id)
  ON DELETE CASCADE ON UPDATE NO ACTION;

CREATE INDEX IF NOT EXISTS idx_profiles_school
  ON public.profiles(school_id);

CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_school_id_fk
  ON public.user_invitations_v2(school_id);

DO $$
BEGIN
  IF (
    SELECT count(*)
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name IN (
        'profiles',
        'user_invitations_v2',
        'departments'
      )
      AND column_name = 'school_id'
      AND data_type = 'uuid'
      AND is_nullable = 'YES'
  ) <> 3 THEN
    RAISE EXCEPTION
      'school_id compatibility repair did not restore all three UUID columns';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM (
      SELECT school_id, organization_id FROM public.profiles
      UNION ALL
      SELECT school_id, organization_id FROM public.user_invitations_v2
      UNION ALL
      SELECT school_id, organization_id FROM public.departments
    ) AS compatibility_rows
    WHERE school_id IS NULL
      AND organization_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION
      'school_id compatibility backfill left organization rows unmapped';
  END IF;
END
$$;

COMMIT;
