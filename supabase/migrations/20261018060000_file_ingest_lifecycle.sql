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

-- A settled outcome is always dated: `usable` and `rejected` are reachable only
-- through a completed inspection, which stamps scanned_at together with the
-- state (settleScan). Without this, a settled row could carry a NULL scanned_at
-- and the rejected-retention index below would hold NULLs the reaper never
-- ages out. Every existing row is `quarantined` or `scan_pending` here, so the
-- constraint is valid for current data.
ALTER TABLE public.file_records
  ADD CONSTRAINT file_records_settled_scanned_at_check
  CHECK (ingest_state NOT IN ('usable', 'rejected') OR scanned_at IS NOT NULL);

-- The scan fields are server-owned. The broad PostgREST grant
-- (20260420140000_grant_postgrest_access.sql) gives `authenticated` INSERT,
-- UPDATE and DELETE on every public table, and the tenant policy filters rows,
-- not columns, so a tenant user could PATCH their own row to
-- ingest_state = 'usable' and bypass inspection. All writes to file_records go
-- through NestJS (service_role, which bypasses RLS and keeps its own grants);
-- no client reads or writes this table directly, so the client roles lose
-- every write privilege. SELECT stays under the tenant policy.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.file_records
      FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public.file_records FROM anon;
  END IF;
END
$$;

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
