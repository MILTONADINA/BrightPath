-- Make created_by nullable in calendar_events table for E2E tests
-- This allows events to be created without a valid user reference

ALTER TABLE IF EXISTS public.calendar_events 
  ALTER COLUMN created_by DROP NOT NULL;

-- Also drop the FK constraint if it references auth.users directly (which causes issues with stale data)
-- We'll keep the column but make it optional
DO $$ 
BEGIN
  -- Check if the constraint exists before trying to drop it
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'calendar_events_created_by_fkey' 
    AND table_name = 'calendar_events'
  ) THEN
    ALTER TABLE public.calendar_events DROP CONSTRAINT calendar_events_created_by_fkey;
  END IF;
END $$;

COMMENT ON COLUMN public.calendar_events.created_by IS 'Optional reference to user who created the event';
