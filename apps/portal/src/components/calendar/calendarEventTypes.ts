import { CalendarEvent } from "@/hooks/useCalendarEvents";

export const EVENT_TYPES = [
  { value: "holiday", label: "🏖️ Holiday", color: "#EF4444" },
  { value: "exam", label: "📝 Exam", color: "#F59E0B" },
  { value: "term_start", label: "🎓 Term Start", color: "#10B981" },
  { value: "term_end", label: "🏁 Term End", color: "#6366F1" },
  { value: "meeting", label: "👥 Meeting", color: "#8B5CF6" },
  { value: "sports", label: "⚽ Sports", color: "#06B6D4" },
  { value: "cultural", label: "🎭 Cultural", color: "#EC4899" },
  { value: "custom", label: "📅 Custom", color: "#64748B" },
];

export const MEETING_PLATFORMS = [
  { value: "google_meet", label: "Google Meet" },
  { value: "zoom", label: "Zoom" },
  { value: "teams", label: "Microsoft Teams" },
  { value: "other", label: "Other" },
];

export const ATTENDEE_TYPES = [
  { value: "all_staff", label: "All Staff" },
  { value: "department", label: "Department" },
  { value: "role", label: "By Role" },
  { value: "class", label: "By Class" },
];

export interface EventFormData {
  title: string;
  description: string;
  event_type: CalendarEvent["event_type"];
  start_date: Date;
  end_date: Date;
  color: string;
  class_section_id: string;
  meeting_url: string;
  meeting_platform: string;
  sync_to_calendar: boolean;
  reminder_enabled: boolean;
  reminder_hours_before: number;
}

export interface AttendeeSettings {
  attendee_type: "all_staff" | "department" | "role" | "class";
  department_id: string;
  role: string;
  class_section_id: string;
}

export const DEFAULT_FORM_DATA: EventFormData = {
  title: "",
  description: "",
  event_type: "custom",
  start_date: new Date(),
  end_date: new Date(),
  color: "#64748B",
  class_section_id: "",
  meeting_url: "",
  meeting_platform: "",
  sync_to_calendar: false,
  reminder_enabled: true,
  reminder_hours_before: 24,
};

export const DEFAULT_ATTENDEE_SETTINGS: AttendeeSettings = {
  attendee_type: "all_staff",
  department_id: "",
  role: "",
  class_section_id: "",
};
