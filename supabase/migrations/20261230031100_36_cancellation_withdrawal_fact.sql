-- Feature 36 FR-018c: the owner may withdraw a recorded cancellation until its
-- effective date; the append-only fact list gains that one word.
ALTER TABLE public.tenant_cancellation_events
  DROP CONSTRAINT IF EXISTS tenant_cancellation_events_fact_check;
ALTER TABLE public.tenant_cancellation_events
  ADD CONSTRAINT tenant_cancellation_events_fact_check CHECK (fact IN (
    'requested', 'withdrawn', 'billing_stop_pending', 'billing_stop_stopped',
    'billing_stop_indeterminate'
  ));
