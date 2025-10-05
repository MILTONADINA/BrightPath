-- Add meeting and reminder fields to calendar_events
ALTER TABLE calendar_events
ADD COLUMN IF NOT EXISTS meeting_url TEXT,
ADD COLUMN IF NOT EXISTS meeting_platform TEXT,
ADD COLUMN IF NOT EXISTS sync_to_calendar BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS reminder_hours_before INTEGER DEFAULT 24;

-- Create event attendees table for tracking who should be notified
CREATE TABLE IF NOT EXISTS calendar_event_attendees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  attendee_type TEXT NOT NULL, -- 'all_staff', 'department', 'role', 'class', 'custom'
  department_id UUID REFERENCES departments(id) ON DELETE CASCADE,
  role app_role,
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(event_id, attendee_type, department_id, role, class_section_id, user_id)
);

-- Enable RLS on event attendees
ALTER TABLE calendar_event_attendees ENABLE ROW LEVEL SECURITY;

-- RLS policies for event attendees
CREATE POLICY "Staff view event attendees in their tenant"
ON calendar_event_attendees FOR SELECT
USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Admins manage event attendees"
ON calendar_event_attendees FOR ALL
USING (
  tenant_id = get_user_tenant(auth.uid()) AND
  (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal'))
);

-- Create event reminders table for tracking sent reminders
CREATE TABLE IF NOT EXISTS calendar_event_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES calendar_events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  reminder_sent_at TIMESTAMPTZ,
  status TEXT DEFAULT 'pending', -- 'pending', 'sent', 'failed'
  tenant_id UUID NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on event reminders
ALTER TABLE calendar_event_reminders ENABLE ROW LEVEL SECURITY;

-- RLS policies for event reminders
CREATE POLICY "Users view own event reminders"
ON calendar_event_reminders FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "System manages event reminders"
ON calendar_event_reminders FOR ALL
USING (true);

-- Function to get attendees for an event
CREATE OR REPLACE FUNCTION get_event_attendees(p_event_id UUID)
RETURNS TABLE(user_id UUID, full_name TEXT, email TEXT, phone TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT p.id, p.full_name, p.email, p.phone
  FROM profiles p
  WHERE p.tenant_id IN (
    SELECT tenant_id FROM calendar_events WHERE id = p_event_id
  )
  AND (
    -- All staff
    EXISTS (
      SELECT 1 FROM calendar_event_attendees ea
      WHERE ea.event_id = p_event_id AND ea.attendee_type = 'all_staff'
    )
    OR
    -- By department
    EXISTS (
      SELECT 1 FROM calendar_event_attendees ea
      INNER JOIN user_roles ur ON ur.user_id = p.id
      WHERE ea.event_id = p_event_id 
      AND ea.attendee_type = 'department'
      AND ea.department_id IS NOT NULL
    )
    OR
    -- By role
    EXISTS (
      SELECT 1 FROM calendar_event_attendees ea
      INNER JOIN user_roles ur ON ur.user_id = p.id AND ur.role = ea.role
      WHERE ea.event_id = p_event_id AND ea.attendee_type = 'role'
    )
    OR
    -- By class
    EXISTS (
      SELECT 1 FROM calendar_event_attendees ea
      INNER JOIN enrollments e ON e.class_section_id = ea.class_section_id
      INNER JOIN students s ON s.id = e.student_id AND s.profile_id = p.id
      WHERE ea.event_id = p_event_id AND ea.attendee_type = 'class'
    )
    OR
    -- Custom individual
    EXISTS (
      SELECT 1 FROM calendar_event_attendees ea
      WHERE ea.event_id = p_event_id 
      AND ea.attendee_type = 'custom' 
      AND ea.user_id = p.id
    )
  );
END;
$$;