-- Fix calendar_events table schema to match frontend expectations

-- Rename columns to match frontend naming (only if they exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name='calendar_events' AND column_name='type') THEN
    ALTER TABLE public.calendar_events RENAME COLUMN type TO event_type;
  END IF;
  
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name='calendar_events' AND column_name='recurring') THEN
    ALTER TABLE public.calendar_events RENAME COLUMN recurring TO is_recurring;
  END IF;
END $$;

-- Add missing columns that frontend expects (IF NOT EXISTS handles duplicates)
ALTER TABLE public.calendar_events
  ADD COLUMN IF NOT EXISTS event_type TEXT,
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS color TEXT,
  ADD COLUMN IF NOT EXISTS is_public_holiday BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS country_code TEXT,
  ADD COLUMN IF NOT EXISTS class_section_id UUID REFERENCES public.classes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS meeting_url TEXT,
  ADD COLUMN IF NOT EXISTS meeting_platform TEXT,
  ADD COLUMN IF NOT EXISTS sync_to_calendar BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_hours_before INTEGER DEFAULT 24;

-- Add indexes for new columns
CREATE INDEX IF NOT EXISTS idx_calendar_events_event_type ON public.calendar_events(event_type);
CREATE INDEX IF NOT EXISTS idx_calendar_events_class_section ON public.calendar_events(class_section_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_country ON public.calendar_events(country_code);
CREATE INDEX IF NOT EXISTS idx_calendar_events_public_holiday ON public.calendar_events(is_public_holiday) WHERE is_public_holiday = true;

-- Add comments
COMMENT ON COLUMN public.calendar_events.event_type IS 'Type of calendar event (meeting, exam, holiday, etc)';
COMMENT ON COLUMN public.calendar_events.is_public_holiday IS 'Whether this is a public holiday';
COMMENT ON COLUMN public.calendar_events.class_section_id IS 'Associated class section (null for general events)';
