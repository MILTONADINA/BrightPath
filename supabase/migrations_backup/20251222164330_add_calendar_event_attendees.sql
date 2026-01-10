-- Create calendar_event_attendees table
CREATE TABLE IF NOT EXISTS public.calendar_event_attendees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.calendar_events(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  attendee_type TEXT NOT NULL CHECK (attendee_type IN ('required', 'optional', 'organizer')),
  response_status TEXT CHECK (response_status IN ('accepted', 'declined', 'tentative', 'pending')),
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(event_id, user_id)
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_calendar_event_attendees_event ON public.calendar_event_attendees(event_id);
CREATE INDEX IF NOT EXISTS idx_calendar_event_attendees_tenant ON public.calendar_event_attendees(tenant_id);
CREATE INDEX IF NOT EXISTS idx_calendar_event_attendees_user ON public.calendar_event_attendees(user_id);
CREATE INDEX IF NOT EXISTS idx_calendar_event_attendees_status ON public.calendar_event_attendees(response_status);

-- Enable RLS
ALTER TABLE public.calendar_event_attendees ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policy
CREATE POLICY "calendar_event_attendees_tenant_isolation"
  ON public.calendar_event_attendees
  FOR ALL
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- Add comments
COMMENT ON TABLE public.calendar_event_attendees IS 'Tracks attendees for calendar events';
COMMENT ON COLUMN public.calendar_event_attendees.attendee_type IS 'Type of attendee participation';
COMMENT ON COLUMN public.calendar_event_attendees.response_status IS 'RSVP status of attendee';
