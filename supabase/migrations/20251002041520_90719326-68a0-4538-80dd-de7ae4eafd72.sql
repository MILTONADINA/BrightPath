-- Enable required extensions for cron jobs
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule monthly invoice generation (runs on the 1st of each month at 00:01 AM)
SELECT cron.schedule(
  'generate-monthly-subscription-invoices',
  '1 0 1 * *',
  $$
  SELECT
    net.http_post(
        url:='https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/scheduled-invoice-generation',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A"}'::jsonb,
        body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);

-- Schedule daily dunning process (runs every day at 09:00 AM to send payment reminders)
SELECT cron.schedule(
  'process-daily-subscription-dunning',
  '0 9 * * *',
  $$
  SELECT
    net.http_post(
        url:='https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/process-subscription-dunning',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A"}'::jsonb,
        body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);