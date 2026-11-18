-- File name: supabase/migrations/20261112081525_counseling_safeguarding_hold_expiry.sql
-- BPA-COUNSELING (features/feature-10-counseling.md, FR-005, edge case
-- "a safeguarding hold exists and the retention period elapses"): a hold gets an
-- explicit, nullable expiry. No default and no backfill: retention periods are
-- jurisdiction policy that no published counseling_policy_versions row supplies
-- (PR-NOTES open question 4), so expires_at stays NULL unless an approved
-- policy value sets it. Expiry marks a hold EXPIRED and never deletes it; the
-- existing bpa_counseling_hold_guard trigger already refuses any change to a
-- non-ACTIVE or legal-hold row and any DELETE.
-- Static ALTER TABLE statements only; RLS and the deny-direct policy from
-- 20261110152441_counseling_safeguarding_hold.sql are unchanged.
BEGIN;

ALTER TABLE public.counseling_safeguarding_holds
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

ALTER TABLE public.counseling_safeguarding_holds
  DROP CONSTRAINT IF EXISTS counseling_safeguarding_holds_state_check;
ALTER TABLE public.counseling_safeguarding_holds
  ADD CONSTRAINT counseling_safeguarding_holds_state_check
  CHECK (state IN ('ACTIVE', 'RELEASED', 'EXPIRED'));

-- An EXPIRED hold had an explicit expiry and no legal hold.
ALTER TABLE public.counseling_safeguarding_holds
  DROP CONSTRAINT IF EXISTS counseling_safeguarding_holds_expiry_check;
ALTER TABLE public.counseling_safeguarding_holds
  ADD CONSTRAINT counseling_safeguarding_holds_expiry_check
  CHECK (state <> 'EXPIRED' OR (expires_at IS NOT NULL AND legal_hold = false));

ALTER TABLE public.counseling_safeguarding_holds ENABLE ROW LEVEL SECURITY;

COMMIT;
