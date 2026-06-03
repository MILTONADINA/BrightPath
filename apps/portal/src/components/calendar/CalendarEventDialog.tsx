import { useState, useEffect } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";
import { format } from "date-fns";

import {
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useAddEventAttendees,
  CalendarEvent,
  EventAttendee,
} from "@/hooks/useCalendarEvents";
import { useClassSections } from "@/hooks/useAcademicData";
import { useDepartments } from "@/hooks/useDepartments";

import {
  EVENT_TYPES,
  EventFormData,
  AttendeeSettings,
  DEFAULT_FORM_DATA,
  DEFAULT_ATTENDEE_SETTINGS,
} from "./calendarEventTypes";
import { EventFormFields } from "./EventFormFields";
import { EventDatePickers } from "./EventDatePickers";
import { EventMeetingSection } from "./EventMeetingSection";
import { EventReminderSection } from "./EventReminderSection";
import { EventAttendeeSection } from "./EventAttendeeSection";

interface CalendarEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event?: CalendarEvent;
}

export function CalendarEventDialog({
  open,
  onOpenChange,
  event,
}: CalendarEventDialogProps) {
  const createMutation = useCreateCalendarEvent();
  const updateMutation = useUpdateCalendarEvent();
  const addAttendeesMutation = useAddEventAttendees();
  const { data: classes } = useClassSections();
  const { data: departments } = useDepartments();

  const [formData, setFormData] = useState<EventFormData>({
    ...DEFAULT_FORM_DATA,
  });
  const [attendeeSettings, setAttendeeSettings] = useState<AttendeeSettings>({
    ...DEFAULT_ATTENDEE_SETTINGS,
  });

  useEffect(() => {
    if (event) {
      setFormData({
        title: event.title,
        description: event.description || "",
        event_type: event.event_type,
        start_date: new Date(event.start_date),
        end_date: new Date(event.end_date),
        color: event.color || "#64748B",
        class_section_id: event.class_section_id || "",
        meeting_url: event.meeting_url || "",
        meeting_platform: event.meeting_platform || "",
        sync_to_calendar: event.sync_to_calendar || false,
        reminder_enabled: event.reminder_enabled ?? true,
        reminder_hours_before: event.reminder_hours_before || 24,
      });
    } else if (!open) {
      setFormData({ ...DEFAULT_FORM_DATA, start_date: new Date(), end_date: new Date() });
      setAttendeeSettings({ ...DEFAULT_ATTENDEE_SETTINGS });
    }
  }, [event, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const eventData = {
      title: formData.title,
      description: formData.description || null,
      event_type: formData.event_type,
      start_date: format(formData.start_date, "yyyy-MM-dd"),
      end_date: format(formData.end_date, "yyyy-MM-dd"),
      color: formData.color,
      class_id: formData.class_id || null,
      is_recurring: false,
      recurrence_rule: null,
      is_public_holiday: false,
      country_code: null,
      meeting_url: formData.meeting_url || null,
      meeting_platform: formData.meeting_platform || null,
      sync_to_calendar: formData.sync_to_calendar,
      reminder_enabled: formData.reminder_enabled,
      reminder_hours_before: formData.reminder_hours_before,
    };

    let eventId: string;
    if (event) {
      await updateMutation.mutateAsync({ id: event.id, ...eventData });
      eventId = event.id;
    } else {
      const created = await createMutation.mutateAsync(eventData);
      eventId = created.id;

      const attendee: Omit<
        EventAttendee,
        "id" | "event_id" | "tenant_id" | "created_at" | "updated_at"
      > = {
        attendee_type: attendeeSettings.attendee_type,
        status: "pending",
      };

      if (
        attendeeSettings.attendee_type === "department" &&
        attendeeSettings.department_id
      ) {
        attendee.department_id = attendeeSettings.department_id;
      } else if (
        attendeeSettings.attendee_type === "class" &&
        attendeeSettings.class_id
      ) {
        attendee.class_id = attendeeSettings.class_id;
      } else if (
        attendeeSettings.attendee_type === "role" &&
        attendeeSettings.role
      ) {
        attendee.role = attendeeSettings.role;
      }

      await addAttendeesMutation.mutateAsync({
        eventId,
        attendees: [attendee],
      });
    }

    onOpenChange(false);
  };

  const selectedType = EVENT_TYPES.find((t) => t.value === formData.event_type);
  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ width: 'calc(100%-2rem)', maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: { sm: '1.5rem' } }}>
            {event ? "Edit Event" : "Create New Event"}
          </DialogTitle>
          <DialogDescription sx={{ fontSize: { sm: '1rem' } }}>
            {event
              ? "Update the event details below"
              : "Fill in the details to create a new calendar event"}
          </DialogDescription>
        </DialogHeader>

        <Box component="form" onSubmit={handleSubmit} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
          <EventFormFields
            formData={formData}
            onFormDataChange={setFormData}
            classes={classes}
          />

          <EventDatePickers
            formData={formData}
            onFormDataChange={setFormData}
          />

          <EventMeetingSection
            formData={formData}
            onFormDataChange={setFormData}
          />

          <EventReminderSection
            formData={formData}
            onFormDataChange={setFormData}
          />

          {!event && (
            <EventAttendeeSection
              attendeeSettings={attendeeSettings}
              onAttendeeSettingsChange={setAttendeeSettings}
              departments={departments}
              classes={classes}
            />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              sx={{ minHeight: { sm: '40px' }, width: { sm: 'auto' } }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading}
              sx={{ minHeight: { sm: '40px' }, width: { sm: 'auto' }, color: 'primary.contrastText', bgcolor: selectedType?.color }}
            >
              {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              {event ? "Update Event" : "Create Event"}
            </Button>
          </DialogFooter>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
