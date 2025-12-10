/**
 * Calendar type definitions
 */

export interface CalendarEvent {
  id: string;
  tenant_id: string;
  title: string;
  description?: string | null;
  event_type: string;
  start_date: string;
  end_date: string;
  is_recurring: boolean;
  recurrence_rule?: string | null;
  color?: string | null;
  is_public_holiday: boolean;
  country_code?: string | null;
  class_section_id?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  meeting_url?: string | null;
  meeting_platform?: string | null;
  sync_to_calendar: boolean;
  reminder_enabled: boolean;
  reminder_hours_before?: number | null;
}

export interface EventAttendee {
  id: string;
  event_id: string;
  user_id?: string;
  status: "accepted" | "declined" | "tentative" | "pending";
  attendee_type?: "all_staff" | "department" | "role" | "class";
  department_id?: string;
  class_section_id?: string;
  role?: string;
  created_at: string;
  updated_at: string;
}
