-- BPA-COUNSELING (features/feature-10-counseling.md, FR-004 and FR-002): the
-- minimum-data referral. A referral carries the learner reference, a category
-- code, an optional short reason and the intent; it holds a status and the
-- time that status last changed, which is the only part a referrer may read.
--
-- learner_id has no foreign key: students carries no (tenant_id, organization_id,
-- id) unique key to reference, and the service predicates tenant and school on
-- every read of it. Earlier columns, keys and RLS come from
-- 20261110145311_counseling_case_notes.sql, which this migration extends.
BEGIN;

ALTER TABLE public.counseling_referrals
  ADD COLUMN learner_id UUID NOT NULL,
  ADD COLUMN reason_short VARCHAR(280),
  ADD COLUMN status_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.counseling_referrals
  ADD CONSTRAINT counseling_referrals_reason_check
    CHECK (reason_short IS NULL OR btrim(reason_short) <> '');

-- Referrer listing: referrer-owned rows, newest first, keyset on (created_at, id).
CREATE INDEX counseling_referrals_referrer_idx
  ON public.counseling_referrals (tenant_id, referrer_principal_id, created_at DESC, id DESC);

COMMIT;
