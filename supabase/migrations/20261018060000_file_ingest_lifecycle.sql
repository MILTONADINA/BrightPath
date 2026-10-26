BEGIN;

-- D3-FILE / API-FILE-001 / INV-STORAGE-004: private user uploads carry an
-- explicit ingest state. Confirmation may only land an object in
-- `quarantined`; a separately executed inspection of the exact immutable
-- object (`object_etag` + `size_bytes` must still match) is the only path to
-- `usable`; a conclusive negative outcome is `rejected`. Reads and business
-- attachment require `usable`.
--
-- Expand-only (INV-CONTRACT-026): the deployed writer inserts without these
-- columns and its rows default to `quarantined` with a NULL `object_etag`.
-- The scan sweep (FilesScanService.sweep) claims those rows; for a NULL eTag it
-- pins the object currently at the path (size must equal the confirmed size),
-- inspects it and, only on a clean verdict, stores that eTag together with
-- `usable`. A NULL eTag is never treated as substitution and never causes a
-- deletion: an unpinnable row stays `quarantined` and is retried up to the
-- attempt cap. Nothing is dropped or renamed.

ALTER TABLE public.file_records
  ADD COLUMN ingest_state text NOT NULL DEFAULT 'quarantined'
    CONSTRAINT file_records_ingest_state_check
    CHECK (ingest_state IN ('quarantined', 'scan_pending', 'usable', 'rejected')),
  ADD COLUMN object_etag text,
  ADD COLUMN scan_policy_version text,
  ADD COLUMN scan_started_at timestamptz,
  ADD COLUMN scanned_at timestamptz,
  ADD COLUMN scan_attempts integer NOT NULL DEFAULT 0
    CONSTRAINT file_records_scan_attempts_check CHECK (scan_attempts >= 0),
  ADD COLUMN rejection_reason text;

-- Rows confirmed before this migration were registered under the pre-lifecycle
-- contract and their bytes were never inspected. No owner decision marks
-- unscanned legacy files usable, so none is made here: each pre-lifecycle row
-- is placed on the scan queue under the distinguishable policy version
-- 'legacy-preinspection' with no scanned_at. The scanner claims it (a
-- scan_pending row with scan_started_at NULL is claimable) and only a
-- conclusive inspection moves it to usable or rejected, so unscanned bytes are
-- never served as inspected.
UPDATE public.file_records
SET ingest_state = 'scan_pending',
    scan_policy_version = 'legacy-preinspection'
WHERE ingest_state = 'quarantined'
  AND scan_policy_version IS NULL;

-- Bounded scan-queue scan: only rows still awaiting a conclusive outcome.
CREATE INDEX idx_file_records_ingest_queue
  ON public.file_records (created_at)
  WHERE deleted_at IS NULL
    AND ingest_state IN ('quarantined', 'scan_pending');

-- Rejected rows keep their metadata for the uploader until the retention
-- reaper removes them; their bytes are removed at rejection time.
CREATE INDEX idx_file_records_rejected_retention
  ON public.file_records (scanned_at)
  WHERE ingest_state = 'rejected';

COMMIT;
