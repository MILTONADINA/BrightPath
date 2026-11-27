-- BP-COMMS-SMS-BUDGET-001 / BP-COMMS-SMS-DISCLOSURE-AC-001 (features/feature-09 FR-017).
-- The spec gives no period length, so the period is not a rolling window and no
-- length is invented. Each budget version carries its own explicit period_start and
-- period_end. A send is admitted only under the latest version whose period covers
-- the server clock, and the period allowance counts acceptances inside that period.
-- The invented policy caps from 20261110141807 (1120 bytes, 10 segments, 10000000
-- allowance) are removed: the operator writes any cap as a field of the record, and
-- the column type keeps only structural validation (positive 32-bit integers).
BEGIN;

ALTER TABLE public.communication_sms_budget_policies
  DROP CONSTRAINT IF EXISTS communication_sms_budget_policies_max_bytes_per_message_check,
  DROP CONSTRAINT IF EXISTS communication_sms_budget_policies_max_segments_per_message_check,
  DROP CONSTRAINT IF EXISTS communication_sms_budget_policies_period_segment_allowance_check;

ALTER TABLE public.communication_sms_budget_policies
  ADD COLUMN period_start timestamptz NOT NULL,
  ADD COLUMN period_end timestamptz NOT NULL,
  ADD CONSTRAINT communication_sms_budget_policies_max_bytes_positive CHECK (max_bytes_per_message > 0),
  ADD CONSTRAINT communication_sms_budget_policies_max_segments_positive CHECK (max_segments_per_message > 0),
  ADD CONSTRAINT communication_sms_budget_policies_allowance_positive CHECK (period_segment_allowance > 0),
  ADD CONSTRAINT communication_sms_budget_policies_period_ordered CHECK (period_end > period_start);

CREATE INDEX IF NOT EXISTS communication_sms_budget_policies_period_idx
  ON public.communication_sms_budget_policies (tenant_id, period_start, period_end);

COMMIT;
