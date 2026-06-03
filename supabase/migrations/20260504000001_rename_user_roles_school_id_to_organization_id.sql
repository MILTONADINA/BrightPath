-- Migration: rename user_roles.school_id → user_roles.organization_id
--
-- Rationale: the column is named `school_id` but its FK has always been
-- `REFERENCES organizations(id)` — i.e. it stores organization IDs, not
-- school IDs. The misleading name caused a workaround in
-- backend/src/owner/owner-dashboard.service.ts:127 where
-- `school.organization_id` is used as the lookup value into
-- `user_roles.school_id`. Renaming the column to its actual semantics
-- removes the cognitive dissonance and unblocks future school-level
-- role scoping (a separate `school_id` FK to `schools(id)` can be added
-- later in a follow-up migration if needed).
--
-- This migration is non-destructive: it only renames the column,
-- index, FK, and unique index. All existing data and FK behaviour is
-- preserved exactly.
--
-- Companion changes (committed alongside this migration; ALL must
-- deploy together — see PR description for the deploy checklist):
--   1. backend/prisma/schema.prisma — rename the field
--   2. backend/src/owner/owner-dashboard.service.ts — drop the
--      `school.organization_id` workaround (use the new field name)
--   3. backend/src/onboarding/onboarding-invitations.controller.ts —
--      rename the field reference (the value being assigned is already
--      an organization_id; no logic change)
--   4. tests that reference user_roles.school_id (auto-search-replace)
--
-- Reversibility: trivial — re-run the migration with the names swapped.
--
-- profiles.school_id and user_invitations_v2.school_id have the same
-- naming bug. They are NOT touched in this migration to keep the
-- blast radius small. Follow-up migrations:
--   - 20260504000002_rename_user_invitations_v2_school_id.sql (deferred)
--   - 20260504000003_rename_profiles_school_id.sql (deferred)
-- Both follow this same pattern.

BEGIN;

-- 1. Rename the column.
ALTER TABLE "public"."user_roles"
  RENAME COLUMN "school_id" TO "organization_id";

-- 2. Rename the per-column index.
ALTER INDEX "public"."idx_user_roles_school"
  RENAME TO "idx_user_roles_organization";

-- 3. Rename the FK constraint so its name matches the column.
ALTER TABLE "public"."user_roles"
  RENAME CONSTRAINT "user_roles_new_school_id_fkey"
  TO "user_roles_organization_id_fkey";

-- 4. Rename the unique index that backs the (user_id, tenant_id,
--    school_id, role) tuple. This is a UNIQUE INDEX created by the
--    Prisma baseline, not a UNIQUE CONSTRAINT — verified on prod by
--    pg_indexes — so the rename uses ALTER INDEX, not
--    ALTER TABLE RENAME CONSTRAINT.
ALTER INDEX "public"."user_roles_new_user_id_tenant_id_school_id_role_key"
  RENAME TO "user_roles_user_id_tenant_id_organization_id_role_key";

-- Sanity-check (will raise NOTICE on success): every existing row
-- still has a valid organization reference. The FK enforcement
-- already guarantees this; the assertion is documentation.
DO $$
DECLARE
  orphan_count integer;
BEGIN
  SELECT COUNT(*) INTO orphan_count
  FROM public.user_roles ur
  WHERE ur.organization_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM public.organizations o WHERE o.id = ur.organization_id
    );

  IF orphan_count > 0 THEN
    RAISE EXCEPTION
      'Found % orphaned user_roles.organization_id values — FK should have prevented this',
      orphan_count;
  END IF;

  RAISE NOTICE 'user_roles.organization_id rename complete; 0 orphans verified';
END $$;

COMMIT;
