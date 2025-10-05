-- Schedule event reminders to run twice daily (morning and afternoon)
SELECT cron.schedule(
  'send-event-reminders-morning',
  '0 8 * * *', -- 8 AM daily
  $$
  SELECT net.http_post(
    url:='https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/send-event-reminders',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A"}'::jsonb
  ) AS request_id;
  $$
);

SELECT cron.schedule(
  'send-event-reminders-evening',
  '0 18 * * *', -- 6 PM daily
  $$
  SELECT net.http_post(
    url:='https://ffvsnhehnjdgowbubxub.supabase.co/functions/v1/send-event-reminders',
    headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmdnNuaGVobmpkZ293YnVieHViIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNzUzNzMsImV4cCI6MjA3NDc1MTM3M30.06V9pGnU1CGaqt02UJnRkwpujQMI1RM3unFdYUbyE6A"}'::jsonb
  ) AS request_id;
  $$
);