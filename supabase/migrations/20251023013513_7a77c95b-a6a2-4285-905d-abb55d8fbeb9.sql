-- ============================================================================
-- SECURITY FIX: Move hard-coded API keys to Supabase Vault
-- ============================================================================
-- 
-- CRITICAL: This migration fixes a security vulnerability where Supabase
-- API keys were hard-coded in pg_cron scheduled jobs. Keys are now stored
-- in Vault and accessed at runtime.
--
-- BEFORE RUNNING THIS MIGRATION:
-- 1. Rotate your Supabase anon key immediately (the old one was exposed in Git)
-- 2. Run this SQL manually to store the NEW key in Vault:
--
--    SELECT vault.create_secret(
--      'EDGE_ANON_KEY',
--      '<YOUR_NEW_ROTATED_ANON_KEY>',
--      'Supabase anon key for edge function calls'
--    );
--
-- ============================================================================

-- Enable Vault extension (if not already enabled)
CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;

-- Drop old insecure cron jobs
SELECT cron.unschedule('generate-monthly-subscription-invoices');
SELECT cron.unschedule('process-daily-subscription-dunning');
SELECT cron.unschedule('send-event-reminders-morning');
SELECT cron.unschedule('send-event-reminders-evening');
SELECT cron.unschedule('cleanup-expired-organizations');

-- Recreate jobs using Vault for secure key access
-- NOTE: These will fail until you manually run vault.create_secret (see above)

-- Schedule monthly invoice generation (runs on the 1st of each month at 00:01 AM)
SELECT cron.schedule(
  'generate-monthly-subscription-invoices-secure',
  '1 0 1 * *',
  $$
  SELECT net.http_post(
    url := 'https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/scheduled-invoice-generation',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret 
        FROM vault.decrypted_secrets 
        WHERE name = 'EDGE_ANON_KEY'
      )
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);

-- Schedule daily dunning process (runs every day at 09:00 AM)
SELECT cron.schedule(
  'process-daily-subscription-dunning-secure',
  '0 9 * * *',
  $$
  SELECT net.http_post(
    url := 'https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/process-subscription-dunning',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret 
        FROM vault.decrypted_secrets 
        WHERE name = 'EDGE_ANON_KEY'
      )
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);

-- Schedule daily cleanup at 2 AM
SELECT cron.schedule(
  'cleanup-expired-organizations-secure',
  '0 2 * * *',
  $$
  SELECT net.http_post(
    url := 'https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/cleanup-expired-data',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret 
        FROM vault.decrypted_secrets 
        WHERE name = 'EDGE_ANON_KEY'
      )
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);

-- Schedule event reminders (morning)
SELECT cron.schedule(
  'send-event-reminders-morning-secure',
  '0 8 * * *',
  $$
  SELECT net.http_post(
    url := 'https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/send-event-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret 
        FROM vault.decrypted_secrets 
        WHERE name = 'EDGE_ANON_KEY'
      )
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);

-- Schedule event reminders (evening)
SELECT cron.schedule(
  'send-event-reminders-evening-secure',
  '0 18 * * *',
  $$
  SELECT net.http_post(
    url := 'https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/send-event-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret 
        FROM vault.decrypted_secrets 
        WHERE name = 'EDGE_ANON_KEY'
      )
    ),
    body := jsonb_build_object('time', now())
  ) as request_id;
  $$
);

-- Add audit entry for key rotation reminder
COMMENT ON EXTENSION supabase_vault IS 
  'SECURITY: API keys moved to Vault. Remember to rotate exposed keys immediately!';
