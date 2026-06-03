-- Migration: enable Supabase Realtime on public.notifications (Render→Vercel Phase 4).
--
-- Replaces the removed Redis pub/sub realtime path. On Vercel serverless the
-- backend cannot hold long-lived SSE/WebSocket connections, so realtime fan-out
-- is delegated to Supabase Realtime: clients subscribe to postgres_changes on
-- public.notifications (filtered by recipient_id) and receive new rows as the
-- backend inserts them. No backend pub/sub required.
--
-- Security: notifications already has RLS enabled with a SELECT policy
-- (recipient_id = auth.uid() OR tenant_id = get_user_tenant_id() OR
-- is_platform_admin()). Supabase Realtime enforces that same RLS for the
-- subscribing (authenticated) client, so a user only receives rows they may
-- read. Clients should still subscribe with a `recipient_id=eq.<uid>` filter
-- for a personal feed.
--
-- Idempotent: only adds the table if it is not already in the publication.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END $$;
