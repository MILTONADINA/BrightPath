-- FR-014: retain version 1 approval and both version 2 facts on the same key.
ALTER TABLE public.webhook_event_types
  ADD COLUMN withdrawal_requested_by uuid,
  ADD COLUMN withdrawal_requested_at timestamptz,
  ADD COLUMN withdrawal_reason varchar(500),
  ADD COLUMN withdrawn_by uuid,
  ADD COLUMN withdrawn_at timestamptz,
  ADD CONSTRAINT webhook_withdrawal_pair CHECK (
    (withdrawal_requested_by IS NULL AND withdrawal_requested_at IS NULL AND withdrawal_reason IS NULL
      AND withdrawn_by IS NULL AND withdrawn_at IS NULL) OR
    (approved_at IS NOT NULL AND withdrawal_requested_by IS NOT NULL AND withdrawal_requested_at IS NOT NULL
      AND withdrawal_reason IS NOT NULL AND length(trim(withdrawal_reason)) > 0
      AND ((withdrawn_at IS NULL AND withdrawn_by IS NULL) OR
        (withdrawn_at IS NOT NULL AND withdrawn_by IS NOT NULL AND withdrawn_by <> withdrawal_requested_by)))
  );
