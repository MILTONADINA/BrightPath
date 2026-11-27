-- BP-BOARDING-LEAVE-APPROVE-001 (US-06.5 / FR-005): leave decisions keep the
-- school policy version they were judged under, so a changed policy forces a
-- fresh review exactly as a changed custody fact does.
--
-- Expand-only. No new table: exeat_requests already has tenant_id and RLS
-- (20260404000002_close_rls_gaps.sql). The column is a positive version number
-- of boarding_placement_policy_versions, never a copy of the policy text. NULL
-- means no review has recorded a policy yet, so approval refuses until one does.

BEGIN;

ALTER TABLE public.exeat_requests
  ADD COLUMN IF NOT EXISTS policy_version INTEGER;

ALTER TABLE public.exeat_requests
  ADD CONSTRAINT exeat_requests_policy_version_check
    CHECK (policy_version IS NULL OR policy_version > 0);

COMMIT;
