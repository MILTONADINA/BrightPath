-- Fix: Update cleanup function with proper search_path
CREATE OR REPLACE FUNCTION public.cleanup_old_webhook_events()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  DELETE FROM public.stripe_webhook_events
  WHERE processed_at < now() - interval '90 days';
END;
$$;