-- Feature 33 FR-018: an incident keeps the retention policy version it was
-- recorded under, so a later publication re-evaluates nothing already
-- collected. Additive: one nullable column; no row is changed or backfilled.
-- A null means no version was stored: the reader then takes the newest version
-- of the class published no later than the incident.
--
-- Restore path: forward recovery. Reversal is a new migration that drops the
-- column, after the build that writes it has been reverted.
BEGIN;

ALTER TABLE public.security_incidents
  ADD COLUMN IF NOT EXISTS retention_policy_version INTEGER
  CHECK (retention_policy_version IS NULL OR retention_policy_version > 0);

COMMIT;
