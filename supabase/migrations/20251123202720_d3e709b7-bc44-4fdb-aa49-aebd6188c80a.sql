-- Batch 15: Add extensive missing columns (Part 4) - Communication and notifications

-- Add more communication columns
ALTER TABLE public.communications
ADD COLUMN IF NOT EXISTS scheduled_by UUID,
ADD COLUMN IF NOT EXISTS approved_by UUID,
ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approval_requested_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
ADD COLUMN IF NOT EXISTS send_immediately BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS recurring BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS recurrence_pattern TEXT,
ADD COLUMN IF NOT EXISTS parent_communication_id UUID;

-- Add more notification columns
ALTER TABLE public.notifications
ADD COLUMN IF NOT EXISTS action_required BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS action_completed BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS action_completed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS grouped_notification_id UUID,
ADD COLUMN IF NOT EXISTS group_key TEXT,
ADD COLUMN IF NOT EXISTS image_url TEXT,
ADD COLUMN IF NOT EXISTS sound TEXT,
ADD COLUMN IF NOT EXISTS vibrate BOOLEAN DEFAULT true;

-- Add more calendar_events columns
ALTER TABLE public.calendar_events
ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS recurrence_rule TEXT,
ADD COLUMN IF NOT EXISTS recurrence_end_date DATE,
ADD COLUMN IF NOT EXISTS reminder_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS reminder_hours_before INTEGER DEFAULT 24,
ADD COLUMN IF NOT EXISTS color TEXT,
ADD COLUMN IF NOT EXISTS meeting_url TEXT,
ADD COLUMN IF NOT EXISTS meeting_platform TEXT,
ADD COLUMN IF NOT EXISTS attendee_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS is_public_holiday BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS country_code TEXT;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_communications_scheduled_by ON public.communications(scheduled_by);
CREATE INDEX IF NOT EXISTS idx_communications_approved_by ON public.communications(approved_by);
CREATE INDEX IF NOT EXISTS idx_communications_approval_status ON public.communications(approval_status);
CREATE INDEX IF NOT EXISTS idx_notifications_action_required ON public.notifications(action_required) WHERE action_required = true;
CREATE INDEX IF NOT EXISTS idx_notifications_group_key ON public.notifications(group_key);
CREATE INDEX IF NOT EXISTS idx_calendar_events_is_recurring ON public.calendar_events(is_recurring);
CREATE INDEX IF NOT EXISTS idx_calendar_events_is_public_holiday ON public.calendar_events(is_public_holiday) WHERE is_public_holiday = true;