import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import type { CalendarEvent } from '@/types/calendar';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { dbDateLabel } from '@/lib/db-calendar-date';

type NewCalendarEvent = Omit<
  CalendarEvent,
  'id' | 'tenant_id' | 'created_at' | 'updated_at' | 'created_by'
>;

function parseRecurrence(value?: string | null): unknown {
  if (!value) return undefined;
  try {
    return JSON.parse(value);
  } catch {
    return undefined;
  }
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (event: NewCalendarEvent) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');
      await requirePermission(profile.id, 'create', 'calendar_events');
      const recurrence = parseRecurrence(event.recurrence_rule);
      const startDate = dbDateLabel(event.start_date);
      const endDate = dbDateLabel(event.end_date);
      if (!startDate || !endDate)
        throw new Error('Calendar event dates are invalid');

      const response = await backendApi.post<{
        id: string;
        tenantId: string;
        title: string;
        description?: string;
        startDate: Date;
        endDate: Date;
        type: string;
      }>('/calendar/events', {
        title: event.title,
        description: event.description || undefined,
        startDate,
        endDate,
        type: event.event_type,
        location: undefined,
        metadata: {
          created_by: profile.id,
          meeting_url: event.meeting_url || undefined,
          recurrence,
        },
        meetingPlatform: event.meeting_platform || undefined,
        syncToCalendar: event.sync_to_calendar,
        reminderEnabled: event.reminder_enabled,
        reminderHoursBefore: event.reminder_hours_before || undefined,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'calendar_event.created',
        entityType: 'calendar_event',
        entityId: response.data.id,
        details: { title: event.title, type: event.event_type },
      });
      return {
        id: response.data.id,
        tenant_id: response.data.tenantId,
        title: response.data.title,
        description: response.data.description || null,
        event_type: response.data.type,
        start_date: dbDateLabel(response.data.startDate) ?? startDate,
        end_date: dbDateLabel(response.data.endDate) ?? endDate,
        is_recurring: !!recurrence,
        recurrence_rule: recurrence ? JSON.stringify(recurrence) : null,
        color: null,
        is_public_holiday: false,
        country_code: null,
        class_id: null,
        created_by: profile.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        meeting_url: event.meeting_url || null,
        meeting_platform: event.meeting_platform || null,
        sync_to_calendar: event.sync_to_calendar || false,
        reminder_enabled: event.reminder_enabled || false,
        reminder_hours_before: event.reminder_hours_before || null,
      } satisfies CalendarEvent;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['calendar_events'] });
      toast.success('Event created successfully');
    },
    onError: (error: Error) =>
      toast.error(`Failed to create event: ${error.message}`),
  });
}

export function useUpdateCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<CalendarEvent> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');
      await requirePermission(profile.id, 'update', 'calendar_events', id);
      const body: Record<string, unknown> = {};
      if (updates.title) body.title = updates.title;
      if (updates.description !== undefined)
        body.description = updates.description;
      if (updates.event_type) body.type = updates.event_type;
      if (updates.start_date) {
        body.startDate = dbDateLabel(updates.start_date);
        if (!body.startDate)
          throw new Error('Calendar event start date is invalid');
      }
      if (updates.end_date) {
        body.endDate = dbDateLabel(updates.end_date);
        if (!body.endDate)
          throw new Error('Calendar event end date is invalid');
      }
      const recurrence = parseRecurrence(updates.recurrence_rule);
      if (recurrence !== undefined) body.recurrence = recurrence;
      if (updates.meeting_platform !== undefined)
        body.meetingPlatform = updates.meeting_platform || undefined;
      if (updates.sync_to_calendar !== undefined)
        body.syncToCalendar = updates.sync_to_calendar;
      if (updates.reminder_enabled !== undefined)
        body.reminderEnabled = updates.reminder_enabled;
      if (updates.reminder_hours_before !== undefined)
        body.reminderHoursBefore = updates.reminder_hours_before;

      await backendApi.put(`/calendar/events/${id}`, body);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'calendar_event.updated',
        entityType: 'calendar_event',
        entityId: id,
        details: { updates: Object.keys(updates) },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['calendar_events'] });
      toast.success('Event updated successfully');
    },
    onError: (error: Error) =>
      toast.error(`Failed to update event: ${error.message}`),
  });
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');
      await requirePermission(profile.id, 'delete', 'calendar_events', id);
      await backendApi.delete(`/calendar/events/${id}`);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'calendar_event.deleted',
        entityType: 'calendar_event',
        entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['calendar_events'] });
      toast.success('Event deleted successfully');
    },
    onError: (error: Error) =>
      toast.error(`Failed to delete event: ${error.message}`),
  });
}
