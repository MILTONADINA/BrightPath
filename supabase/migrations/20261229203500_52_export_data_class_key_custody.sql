-- BPB-API-COHORT-EXPORT (feature 52) FR-004: an export job binds its data classes and
-- its key-custody reference. PROVISIONAL (owner to confirm the custody arrangement); see
-- features/feature-52-api-cohort-export.md. The reference is a non-secret name, never key
-- material. Additive: two new columns and one constraint; no existing value changes.
-- The constraint is NOT VALID, so it binds new writes and scans no existing row. No export
-- is enabled by this migration.
-- Restore path: a new migration that drops the constraint export_jobs_ready_custody_bound,
--   then the columns key_custody_ref and data_classes.
BEGIN;

ALTER TABLE public.export_jobs
  ADD COLUMN IF NOT EXISTS data_classes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS key_custody_ref text;

-- No state that holds releasable bytes exists without both bindings (FR-004).
ALTER TABLE public.export_jobs
  ADD CONSTRAINT export_jobs_ready_custody_bound CHECK (
    state NOT IN ('VERIFIED', 'READY', 'PARTIAL') OR (
      cardinality(data_classes) > 0
      AND btrim(coalesce(key_custody_ref, '')) <> ''
    )
  ) NOT VALID;

COMMIT;
