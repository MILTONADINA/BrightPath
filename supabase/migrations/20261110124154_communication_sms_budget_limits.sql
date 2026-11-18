-- BP-COMMS-SMS-BUDGET-001 / BP-COMMS-SMS-DISCLOSURE-AC-001 (features/feature-09 FR-017).
-- The approved SMS budget carries three limits, each refused independently:
--   max_bytes_per_message     UTF-8 bytes of one message body
--   max_segments_per_message  encoded segments of one message body
--   period_segment_allowance  segments admitted for a tenant in one rolling 24h period
-- The first migration's single per-send segment column is replaced. The table is
-- append-only and starts empty, so no existing row needs a backfill.
-- communication_provider_acceptances records the segments each accepted message used,
-- so the period allowance is measured from accepted evidence only.
BEGIN;

ALTER TABLE public.communication_sms_budget_policies
  DROP COLUMN IF EXISTS max_segments_per_send,
  ADD COLUMN max_bytes_per_message integer NOT NULL CHECK (max_bytes_per_message BETWEEN 1 AND 1120),
  ADD COLUMN max_segments_per_message integer NOT NULL CHECK (max_segments_per_message BETWEEN 1 AND 10),
  ADD COLUMN period_segment_allowance integer NOT NULL CHECK (period_segment_allowance BETWEEN 1 AND 10000000);

ALTER TABLE public.communication_provider_acceptances
  ADD COLUMN IF NOT EXISTS segments integer NOT NULL DEFAULT 1 CHECK (segments BETWEEN 1 AND 100);

CREATE INDEX IF NOT EXISTS communication_provider_acceptances_period_idx
  ON public.communication_provider_acceptances (tenant_id, channel, accepted_at);

COMMIT;
