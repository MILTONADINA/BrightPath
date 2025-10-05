-- Enable pg_cron and pg_net extensions for scheduled jobs
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Schedule daily cleanup of expired organization data at 2 AM
SELECT cron.schedule(
  'cleanup-expired-organizations',
  '0 2 * * *', -- Run at 2 AM every day
  $$
  SELECT
    net.http_post(
      url:='https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/cleanup-expired-data',
      headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A"}'::jsonb,
      body:=concat('{"time": "', now(), '"}')::jsonb
    ) as request_id;
  $$
);