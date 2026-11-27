-- BPA-OFFLINE-RECOVERY (features/feature-28-offline-recovery.md, Data Model
-- Requirements; BP-COUNTRY-PROFILE-EVIDENCE-001 FR-001, FR-003).
--
-- 1. release_profile_operation_admission: the control-plane catalogue of
--    admitted (profile, country, institution type, catalogue operation,
--    evidence cohort) tuples. Closed control-plane class provisioned only by
--    the release-authority lane (ADR-007): no tenant_id by design, scope is
--    server-derived, independently reviewed (INV-AUTHZ-028). No row is
--    inserted here; FIRST_SCHOOL_PORTAL_V1 admits no offline-recovery
--    operation, and absence of a tuple is denial.
-- 2. offline_packs gains the issuance profile stamp (profile_id,
--    profile_generation) and the ADR-006 leaf organization_id it was issued
--    for. offline_pack_downloads (the per-device pack sync record) gains the
--    same stamp. All new columns are nullable: an unstamped legacy row, or a
--    NULL organization_id, never matches an admitted read (NULL is never a
--    wildcard), so legacy rows fail closed.
--
-- Reversible: the statements under "Reverse" at the end undo this file.
BEGIN;

CREATE TABLE IF NOT EXISTS public.release_profile_operation_admission (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id             text NOT NULL CHECK (btrim(profile_id) <> ''),
  country_code           text NOT NULL CHECK (btrim(country_code) <> ''),
  institution_type       text NOT NULL CHECK (btrim(institution_type) <> ''),
  catalogue_operation_id text NOT NULL CHECK (btrim(catalogue_operation_id) <> ''),
  evidence_cohort_id     text NOT NULL CHECK (btrim(evidence_cohort_id) <> ''),
  effective_from         timestamptz NOT NULL,
  effective_to           timestamptz,
  profile_generation     integer NOT NULL CHECK (profile_generation >= 1),
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT release_profile_operation_admission_window_check
    CHECK (effective_to IS NULL OR effective_to > effective_from),
  CONSTRAINT release_profile_operation_admission_tuple_key
    UNIQUE (profile_id, country_code, institution_type,
            catalogue_operation_id, profile_generation)
);

ALTER TABLE public.release_profile_operation_admission ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.release_profile_operation_admission FROM anon, authenticated;

DROP POLICY IF EXISTS release_profile_operation_admission_deny_direct
  ON public.release_profile_operation_admission;
CREATE POLICY release_profile_operation_admission_deny_direct
  ON public.release_profile_operation_admission
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

ALTER TABLE public.offline_packs
  ADD COLUMN IF NOT EXISTS profile_id text,
  ADD COLUMN IF NOT EXISTS profile_generation integer,
  ADD COLUMN IF NOT EXISTS organization_id uuid;

ALTER TABLE public.offline_packs
  DROP CONSTRAINT IF EXISTS offline_packs_tenant_organization_fkey;
ALTER TABLE public.offline_packs
  ADD CONSTRAINT offline_packs_tenant_organization_fkey
  FOREIGN KEY (tenant_id, organization_id)
  REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE;

ALTER TABLE public.offline_packs
  DROP CONSTRAINT IF EXISTS offline_packs_profile_generation_check;
ALTER TABLE public.offline_packs
  ADD CONSTRAINT offline_packs_profile_generation_check
  CHECK (profile_generation IS NULL OR profile_generation >= 1);

CREATE INDEX IF NOT EXISTS idx_offline_packs_tenant_organization
  ON public.offline_packs (tenant_id, organization_id);

ALTER TABLE public.offline_pack_downloads
  ADD COLUMN IF NOT EXISTS profile_id text,
  ADD COLUMN IF NOT EXISTS profile_generation integer;

ALTER TABLE public.offline_pack_downloads
  DROP CONSTRAINT IF EXISTS offline_pack_downloads_profile_generation_check;
ALTER TABLE public.offline_pack_downloads
  ADD CONSTRAINT offline_pack_downloads_profile_generation_check
  CHECK (profile_generation IS NULL OR profile_generation >= 1);

COMMIT;

-- Reverse (run as one transaction to undo this migration):
-- BEGIN;
-- ALTER TABLE public.offline_pack_downloads
--   DROP CONSTRAINT IF EXISTS offline_pack_downloads_profile_generation_check,
--   DROP COLUMN IF EXISTS profile_generation,
--   DROP COLUMN IF EXISTS profile_id;
-- DROP INDEX IF EXISTS public.idx_offline_packs_tenant_organization;
-- ALTER TABLE public.offline_packs
--   DROP CONSTRAINT IF EXISTS offline_packs_profile_generation_check,
--   DROP CONSTRAINT IF EXISTS offline_packs_tenant_organization_fkey,
--   DROP COLUMN IF EXISTS organization_id,
--   DROP COLUMN IF EXISTS profile_generation,
--   DROP COLUMN IF EXISTS profile_id;
-- DROP TABLE IF EXISTS public.release_profile_operation_admission;
-- COMMIT;
