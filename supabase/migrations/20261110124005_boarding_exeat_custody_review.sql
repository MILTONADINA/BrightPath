-- BP-BOARDING-LEAVE-APPROVE-001 (US-06.5 / FR-005): leave approval rechecks
-- custody and keeps the reasons of a review, a rejection and an appeal.
--
-- Expand-only. No new table, so RLS and tenant_id are unchanged: exeat_requests
-- already has tenant_id and RLS (20260404000002_close_rls_gaps.sql). The custody
-- columns hold a SHA-256 digest of the custody facts the request was judged
-- against, never a copy of custody truth (features/feature-06-boarding.md
-- Assumptions). Existing pending rows have a NULL digest and must be reviewed
-- (custody-review endpoint) before they can be approved.

BEGIN;

ALTER TABLE public.exeat_requests
  ADD COLUMN IF NOT EXISTS custody_fingerprint VARCHAR(64),
  ADD COLUMN IF NOT EXISTS custody_reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS custody_review_reason VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS appeal_reason VARCHAR(1000),
  ADD COLUMN IF NOT EXISTS appealed_at TIMESTAMPTZ;

ALTER TABLE public.exeat_requests
  ADD CONSTRAINT exeat_requests_custody_fingerprint_check
    CHECK (custody_fingerprint IS NULL OR custody_fingerprint ~ '^[0-9a-f]{64}$');

COMMIT;
