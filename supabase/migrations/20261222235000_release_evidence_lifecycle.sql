-- Feature 80 FR-023 / FR-024 (J200): the lifecycle columns of release_evidence.
-- A record names its release, its recorder and, for a correction, the record it
-- supersedes. The table stays append-only (20261110124429) and stays in the
-- PLATFORM_CONTROL_PLANE class with row security enabled and deny-direct policy:
-- no policy, grant or privilege changes here.
--
-- Additive only: every column is nullable, nothing existing is rewritten or
-- backfilled, and rows written before this file keep NULL in all of them.
--
-- Forward recovery: if a defect is found, ship a later migration that drops the
--   triggers release_evidence_lineage and its function
--   bp_release_evidence_lineage_guard(), then the added constraints and columns.
--   Export rows recorded since apply first: dropping the columns loses who
--   recorded them and what they supersede.
BEGIN;

ALTER TABLE public.release_evidence
  ADD COLUMN IF NOT EXISTS release_manifest_digest char(64),
  ADD COLUMN IF NOT EXISTS recorded_by uuid,
  ADD COLUMN IF NOT EXISTS recorded_by_kind text,
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS request_digest char(64),
  ADD COLUMN IF NOT EXISTS supersedes_id uuid;

ALTER TABLE public.release_evidence
  ADD CONSTRAINT release_evidence_intent_key UNIQUE (intent_id),
  -- One successor per record, enforced under concurrency.
  ADD CONSTRAINT release_evidence_supersedes_key UNIQUE (supersedes_id),
  ADD CONSTRAINT release_evidence_supersedes_id_fkey
    FOREIGN KEY (supersedes_id) REFERENCES public.release_evidence (id) ON DELETE RESTRICT,
  ADD CONSTRAINT release_evidence_recorder_kind_check
    CHECK (recorded_by_kind IN ('PLATFORM_OPERATOR', 'RELEASE_PIPELINE')),
  -- A recorded request carries its whole provenance or none of it.
  ADD CONSTRAINT release_evidence_recorded_check CHECK (
    num_nulls(release_manifest_digest, recorded_by, recorded_by_kind, intent_id, request_digest) IN (0, 5)
  ),
  ADD CONSTRAINT release_evidence_correction_recorded_check
    CHECK (supersedes_id IS NULL OR intent_id IS NOT NULL);

-- A recorded row takes the database's time. A correction stays in its lineage
-- and replaces only the newest record of it; the advisory lock serialises
-- recorded appends of one lineage so that "newest" holds under concurrency.
CREATE OR REPLACE FUNCTION public.bp_release_evidence_lineage_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  target public.release_evidence%ROWTYPE;
  newest uuid;
BEGIN
  IF NEW.intent_id IS NULL THEN
    RETURN NEW;
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(
    concat_ws('|', 'release_evidence', NEW.surface, NEW.artifact_digest, NEW.catalogue_digest, NEW.kind), 0));
  NEW.captured_at := clock_timestamp();
  IF NEW.supersedes_id IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT * INTO target FROM public.release_evidence WHERE id = NEW.supersedes_id;
  SELECT id INTO newest FROM public.release_evidence
    WHERE surface = NEW.surface AND artifact_digest = NEW.artifact_digest
      AND catalogue_digest = NEW.catalogue_digest AND kind = NEW.kind
    ORDER BY captured_at DESC, id DESC LIMIT 1;
  IF target.id IS NULL OR newest IS DISTINCT FROM target.id
     OR (target.release_manifest_digest IS NOT NULL
         AND target.release_manifest_digest <> NEW.release_manifest_digest) THEN
    RAISE EXCEPTION 'release evidence lineage: only the newest record of the same release, surface, artifact and kind can be superseded'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bp_release_evidence_lineage_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS release_evidence_lineage ON public.release_evidence;
CREATE TRIGGER release_evidence_lineage
  BEFORE INSERT ON public.release_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bp_release_evidence_lineage_guard();

COMMIT;
