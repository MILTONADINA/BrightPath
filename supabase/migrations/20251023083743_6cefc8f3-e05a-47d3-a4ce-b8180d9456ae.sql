-- Create table for Stripe webhook idempotency
CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for fast lookup
CREATE INDEX idx_stripe_webhook_events_event_id ON public.stripe_webhook_events(event_id);
CREATE INDEX idx_stripe_webhook_events_processed_at ON public.stripe_webhook_events(processed_at);

-- Enable RLS (table doesn't need user access, only service role)
ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

-- No policies needed - only service role edge functions access this table

-- Cleanup function for old webhook events (keep 90 days)
CREATE OR REPLACE FUNCTION public.cleanup_old_webhook_events()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.stripe_webhook_events
  WHERE processed_at < now() - interval '90 days';
END;
$$;

COMMENT ON TABLE public.stripe_webhook_events IS 'Tracks processed Stripe webhook events for idempotency';
COMMENT ON COLUMN public.stripe_webhook_events.event_id IS 'Stripe event ID (evt_...)';
COMMENT ON COLUMN public.stripe_webhook_events.event_type IS 'Stripe event type (e.g., payment_intent.succeeded)';
COMMENT ON COLUMN public.stripe_webhook_events.processed_at IS 'When the webhook was successfully processed';