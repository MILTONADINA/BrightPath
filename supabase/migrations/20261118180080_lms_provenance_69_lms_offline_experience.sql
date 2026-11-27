-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124430_69_lms_offline_experience.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_channel_authorizations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_channel_authorizations_bump_version_no ON public.lms_channel_authorizations;
CREATE TRIGGER lms_channel_authorizations_bump_version_no BEFORE UPDATE ON public.lms_channel_authorizations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_channel_authorizations ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_channel_authorizations ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_channel_authorizations_operation_idx ON public.lms_channel_authorizations (tenant_id, operation_id);

ALTER TABLE public.lms_measurement_evidence ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_measurement_evidence_bump_version_no ON public.lms_measurement_evidence;
CREATE TRIGGER lms_measurement_evidence_bump_version_no BEFORE UPDATE ON public.lms_measurement_evidence
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_measurement_evidence ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_measurement_evidence ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_measurement_evidence_operation_idx ON public.lms_measurement_evidence (operation_id);

ALTER TABLE public.lms_media_representations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_media_representations_bump_version_no ON public.lms_media_representations;
CREATE TRIGGER lms_media_representations_bump_version_no BEFORE UPDATE ON public.lms_media_representations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_media_representations ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_media_representations ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_media_representations_operation_idx ON public.lms_media_representations (tenant_id, operation_id);

ALTER TABLE public.lms_offline_authorizations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_offline_authorizations_bump_version_no ON public.lms_offline_authorizations;
CREATE TRIGGER lms_offline_authorizations_bump_version_no BEFORE UPDATE ON public.lms_offline_authorizations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_offline_leases ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_offline_leases_bump_version_no ON public.lms_offline_leases;
CREATE TRIGGER lms_offline_leases_bump_version_no BEFORE UPDATE ON public.lms_offline_leases
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_offline_quiz_proofs ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_offline_quiz_proofs_bump_version_no ON public.lms_offline_quiz_proofs;
CREATE TRIGGER lms_offline_quiz_proofs_bump_version_no BEFORE UPDATE ON public.lms_offline_quiz_proofs
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_offline_quiz_proofs ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_offline_quiz_proofs ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_offline_quiz_proofs_operation_idx ON public.lms_offline_quiz_proofs (tenant_id, operation_id);

ALTER TABLE public.lms_transfer_limits ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_transfer_limits_bump_version_no ON public.lms_transfer_limits;
CREATE TRIGGER lms_transfer_limits_bump_version_no BEFORE UPDATE ON public.lms_transfer_limits
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_transfer_limits ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_transfer_limits ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_transfer_limits_operation_idx ON public.lms_transfer_limits (tenant_id, operation_id);

