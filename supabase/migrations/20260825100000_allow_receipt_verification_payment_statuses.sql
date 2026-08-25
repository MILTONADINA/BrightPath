-- Receipt verification writes `rejected` and `flagged` as durable workflow
-- states. Keep every status already permitted by the live constraint and add
-- only those two DTO-authorized states, so the application contract and the
-- database cannot reject one another.
ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS chk_payments_status;

ALTER TABLE public.payments
  ADD CONSTRAINT chk_payments_status
  CHECK (status IN (
    'pending',
    'completed',
    'failed',
    'cancelled',
    'refunded',
    'verified',
    'disputed',
    'rejected',
    'flagged'
  ));
