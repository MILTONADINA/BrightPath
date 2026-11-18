-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124334_lms_content_publication_capability.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_capability_profile ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_capability_profile_bump_version_no ON public.lms_capability_profile;
CREATE TRIGGER lms_capability_profile_bump_version_no BEFORE UPDATE ON public.lms_capability_profile
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_capability_profile ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_capability_profile ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_capability_profile_operation_idx ON public.lms_capability_profile (tenant_id, operation_id);

ALTER TABLE public.lms_external_resource_registry ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_external_resource_registry_bump_version_no ON public.lms_external_resource_registry;
CREATE TRIGGER lms_external_resource_registry_bump_version_no BEFORE UPDATE ON public.lms_external_resource_registry
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_external_resource_registry ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_external_resource_registry ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_external_resource_registry_operation_idx ON public.lms_external_resource_registry (tenant_id, operation_id);

ALTER TABLE public.lms_material_guardian_grants ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_material_guardian_grants_bump_version_no ON public.lms_material_guardian_grants;
CREATE TRIGGER lms_material_guardian_grants_bump_version_no BEFORE UPDATE ON public.lms_material_guardian_grants
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_material_guardian_grants ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_material_guardian_grants ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_material_guardian_grants_operation_idx ON public.lms_material_guardian_grants (tenant_id, operation_id);

