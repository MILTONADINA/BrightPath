-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124515_72_lms_video_provider.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_join_grants ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_join_grants_bump_version_no ON public.lms_join_grants;
CREATE TRIGGER lms_join_grants_bump_version_no BEFORE UPDATE ON public.lms_join_grants
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_lessons ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_lessons_bump_version_no ON public.lms_lessons;
CREATE TRIGGER lms_lessons_bump_version_no BEFORE UPDATE ON public.lms_lessons
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_participation_evidence ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_participation_evidence_bump_version_no ON public.lms_participation_evidence;
CREATE TRIGGER lms_participation_evidence_bump_version_no BEFORE UPDATE ON public.lms_participation_evidence
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_participation_evidence ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_participation_evidence ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_participation_evidence_operation_idx ON public.lms_participation_evidence (tenant_id, operation_id);

ALTER TABLE public.lms_provider_sessions ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_provider_sessions_bump_version_no ON public.lms_provider_sessions;
CREATE TRIGGER lms_provider_sessions_bump_version_no BEFORE UPDATE ON public.lms_provider_sessions
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_recording_authorizations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_recording_authorizations_bump_version_no ON public.lms_recording_authorizations;
CREATE TRIGGER lms_recording_authorizations_bump_version_no BEFORE UPDATE ON public.lms_recording_authorizations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_recordings ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_recordings_bump_version_no ON public.lms_recordings;
CREATE TRIGGER lms_recordings_bump_version_no BEFORE UPDATE ON public.lms_recordings
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_video_callback_holds ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_video_callback_holds_bump_version_no ON public.lms_video_callback_holds;
CREATE TRIGGER lms_video_callback_holds_bump_version_no BEFORE UPDATE ON public.lms_video_callback_holds
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_video_callback_holds ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_video_callback_holds ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_video_callback_holds_operation_idx ON public.lms_video_callback_holds (tenant_id, operation_id);

ALTER TABLE public.lms_video_provider_profiles ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_video_provider_profiles_bump_version_no ON public.lms_video_provider_profiles;
CREATE TRIGGER lms_video_provider_profiles_bump_version_no BEFORE UPDATE ON public.lms_video_provider_profiles
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_video_provider_profiles ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_video_provider_profiles ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_video_provider_profiles_operation_idx ON public.lms_video_provider_profiles (tenant_id, operation_id);

