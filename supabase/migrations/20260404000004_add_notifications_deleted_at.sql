-- Add deleted_at column for soft deletes on notifications
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Index to efficiently filter out soft-deleted rows
CREATE INDEX IF NOT EXISTS idx_notifications_deleted_at
  ON public.notifications (deleted_at)
  WHERE deleted_at IS NULL;
