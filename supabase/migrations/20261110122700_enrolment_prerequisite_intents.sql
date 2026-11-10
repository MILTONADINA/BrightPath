-- BP-ENROLMENT-CREATE-001 (FR-021, FR-022; feature-31-record-boundaries.md).
--
-- An authorized prerequisite record is written through an idempotent operation:
-- each record carries the client intent and a digest of its content, so a retry
-- or a lost response yields the same record and never a second authorization.
-- The record stays append-only (the existing guard is unchanged).
BEGIN;

ALTER TABLE public.enrolment_prerequisite_records
  ADD COLUMN IF NOT EXISTS intent_id uuid,
  ADD COLUMN IF NOT EXISTS request_digest text CHECK (request_digest IS NULL OR char_length(request_digest) = 64);

CREATE UNIQUE INDEX IF NOT EXISTS uq_enrolment_prereq_record_intent
  ON public.enrolment_prerequisite_records (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

COMMIT;
