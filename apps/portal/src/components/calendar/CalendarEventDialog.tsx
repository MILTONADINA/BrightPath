import { useState, useEffect } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Box } from '@mui/material';

import {
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useAddEventAttendees,
  CalendarEvent,
  EventAttendee,
} from '@/hooks/useCalendarEvents';
import { useClassSections } from '@/hooks/useAcademicData';
import { useDepartments } from '@/hooks/useDepartments';

import {
  EVENT_TYPES,
  EventFormData,
  AttendeeSettings,
  createDefaultEventFormData,
  DEFAULT_ATTENDEE_SETTINGS,
} from './calendarEventTypes';
import { EventFormFields } from './EventFormFields';
import { EventDatePickers } from './EventDatePickers';
import { EventMeetingSection } from './EventMeetingSection';
import { EventReminderSection } from './EventReminderSection';
import { EventAttendeeSection } from './EventAttendeeSection';
import { dbDateToLocalDate, localDateLabel } from '@/lib/db-calendar-date';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { prodConsole } from '@/lib/production-logger';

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
  const { locale, isLoading: configLoading } = useTenantConfig();

  const [formData, setFormData] = useState<EventFormData>(() =>
    createDefaultEventFormData(
      configLoading ? undefined : locale.timezone,
    ),
  );
  const [attendeeSettings, setAttendeeSettings] = useState<AttendeeSettings>({
    ...DEFAULT_ATTENDEE_SETTINGS,
  });

  useEffect(() => {
    if (event) {
      const startDate = dbDateToLocalDate(event.start_date);
      const endDate = dbDateToLocalDate(event.end_date);
      const tenantDay = configLoading
        ? null
        : createDefaultEventFormData(locale.timezone).start_date;
      setFormData({
        title: event.title,
        description: event.description || '',
        event_type: event.event_type,
        start_date: startDate ?? tenantDay,
        end_date: endDate ?? startDate ?? tenantDay,
        color: event.color || '#64748B',
        class_section_id: event.class_id || '',
        meeting_url: event.meeting_url || '',
        meeting_platform: event.meeting_platform || '',
        sync_to_calendar: event.sync_to_calendar || false,
        reminder_enabled: event.reminder_enabled ?? false,
        reminder_hours_before: event.reminder_hours_before || 24,
      });
    } else if (!configLoading) {
      setFormData((current) =>
        !open || !current.start_date
          ? createDefaultEventFormData(locale.timezone)
          : current,
      );
      if (!open) setAttendeeSettings({ ...DEFAULT_ATTENDEE_SETTINGS });
    }
  }, [configLoading, event, locale.timezone, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const eventData = {
      title: formData.title,
      description: formData.description || null,
      event_type: formData.event_type,
      start_date: localDateLabel(formData.start_date) ?? '',
      end_date: localDateLabel(formData.end_date) ?? '',
      color: formData.color,
      class_id: formData.class_section_id || null,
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

    let eventId: string | undefined;
    try {
      if (event) {
        await updateMutation.mutateAsync({ id: event.id, ...eventData });
      } else {
        const created = await createMutation.mutateAsync(eventData);
        eventId = created.id;
      }
    } catch (error: unknown) {
      // useCreateCalendarEvent/useUpdateCalendarEvent.onError already toast; keep the dialog open.
      prodConsole.error('[CalendarEventDialog] Submit failed:', error);
      return;
    }

    if (!event && eventId) {

      // Backend EventAttendeeItemDto whitelists only
      // { user_id?, attendee_type, response_status?, attended? } under
      // forbidNonWhitelisted=true, and addAttendees() does not expand a
      // department/class/role server-side. Send exactly those fields — sending
      // `status` or department_id/class_id/role here deterministically 400s.
      const attendee: Omit<
        EventAttendee,
        'id' | 'event_id' | 'tenant_id' | 'created_at' | 'updated_at'
      > = {
        attendee_type: attendeeSettings.attendee_type,
        response_status: 'pending',
      };

      // The event is already persisted. Adding attendees is a best-effort
      // follow-up — if it fails (e.g. transient 4xx/5xx) the event must not be
      // stranded: surface the error via the mutation's onError toast but still
      // close the dialog so the user is not stuck on a created-but-open form.
      try {
        await addAttendeesMutation.mutateAsync({
          eventId,
          attendees: [attendee],
        });
      } catch {
        // onError in useAddEventAttendees already surfaced a toast.
      }
    }

    onOpenChange(false);
  };

  const selectedType = EVENT_TYPES.find((t) => t.value === formData.event_type);
  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        sx={{
          width: 'calc(100%-2rem)',
          maxWidth: '2xl',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
      >
        <DialogHeader>
          <DialogTitle
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              fontSize: { sm: '1.5rem' },
            }}
          >
            {event ? 'Edit Event' : 'Create New Event'}
          </DialogTitle>
          <DialogDescription sx={{ fontSize: { sm: '1rem' } }}>
            {event
              ? 'Update the event details below'
              : 'Fill in the details to create a new calendar event'}
          </DialogDescription>
        </DialogHeader>

        <Box
          component="form"
          onSubmit={(e) => { void handleSubmit(e); }}
          sx={{
            display: { sm: 'flex' },
            flexDirection: { sm: 'column' },
            gap: { sm: 3 },
          }}
        >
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
              disabled={
                isLoading ||
                configLoading ||
                !formData.start_date ||
                !formData.end_date
              }
              sx={{
                minHeight: { sm: '40px' },
                width: { sm: 'auto' },
                color: 'primary.contrastText',
                bgcolor: selectedType?.color,
              }}
            >
              {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
              {event ? 'Update Event' : 'Create Event'}
            </Button>
          </DialogFooter>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
