-- Review of batch 38 (F1): an official transcript issue replay must be bound to the
-- effect-defining digest (API_DESIGN_SPEC:38), and requested_fields decides which fields
-- the signed document may carry. The issuance row recorded only the effective document,
-- not the request, so a replay with another field set could not be told apart from the
-- first. This adds the sha256 of the sorted unique requested_fields to the row.
--
-- Nullable: rows issued before this migration have no digest; the backend then compares
-- the fields of their stored document. The table's append-only trigger is untouched (it
-- blocks UPDATE/DELETE; the column is written only by INSERT), RLS stays enabled with the
-- deny policy, and no grant changes.
--
-- Forward recovery: additive. Reversal is a new migration that drops the constraint
-- transcript_issuances_requested_fields_digest_format, then the column
-- requested_fields_digest. Replays of issued rows then lose the field-set binding.
BEGIN;

ALTER TABLE public.transcript_issuances
  ADD COLUMN IF NOT EXISTS requested_fields_digest text;

ALTER TABLE public.transcript_issuances
  DROP CONSTRAINT IF EXISTS transcript_issuances_requested_fields_digest_format;
ALTER TABLE public.transcript_issuances
  ADD CONSTRAINT transcript_issuances_requested_fields_digest_format CHECK (
    requested_fields_digest IS NULL OR requested_fields_digest ~ '^sha256:[0-9a-f]{64}$'
  );

COMMIT;
