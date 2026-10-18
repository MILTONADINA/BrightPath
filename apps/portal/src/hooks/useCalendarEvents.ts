import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as calendarApi from '@/lib/api/calendar';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { backendApi } from '@/lib/backend-api';
import type { CalendarEvent, EventAttendee } from '@/types/calendar';
import { requirePermission } from '@/lib/authorization/checkPermissions';
import { logAuditEvent } from '@/lib/audit/auditLogger';
import { dbDateLabel } from '@/lib/db-calendar-date';

// Re-export for backwards compatibility
export type { CalendarEvent, EventAttendee };

export function useCalendarEvents(startDate?: string, endDate?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['calendar_events', profile?.tenant_id, startDate, endDate],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      // Backend derives tenantId from the JWT; sending it trips forbidNonWhitelisted (400).
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const response = await backendApi.get<
        | Array<{
            id: string;
            tenantId: string;
            title: string;
            description?: string;
            startDate: Date;
            endDate: Date;
            type: string;
            allDay?: boolean;
            location?: string;
            metadata?: { meeting_url?: string | null };
            meetingPlatform?: string;
            syncToCalendar?: boolean;
            reminderEnabled?: boolean;
            reminderHoursBefore?: number;
          }>
        | {
            data: Array<{
              id: string;
              tenantId: string;
              title: string;
              description?: string;
              startDate: Date;
              endDate: Date;
              type: string;
              allDay?: boolean;
              location?: string;
            }>;
          }
      >(`/calendar/events?${params.toString()}`);

      const body = response.data as { data?: unknown } | unknown[];
      const events = (
        Array.isArray(body) ? body : (body?.data ?? [])
      ) as Array<{
        id: string;
        tenantId: string;
        title: string;
        description?: string;
        startDate: Date;
        endDate: Date;
        type: string;
        allDay?: boolean;
        location?: string;
        metadata?: { meeting_url?: string | null };
        meetingPlatform?: string;
        syncToCalendar?: boolean;
        reminderEnabled?: boolean;
        reminderHoursBefore?: number;
      }>;

      return events.map((e) => {
        const startDate = dbDateLabel(e.startDate);
        const endDate = dbDateLabel(e.endDate);
        return {
          id: e.id,
          tenant_id: e.tenantId,
          title: e.title,
          description: e.description || null,
          event_type: e.type,
          start_date: startDate ?? '',
          end_date: endDate ?? '',
          is_all_day: e.allDay ?? false,
          location: e.location ?? null,
          is_recurring: false,
          recurrence_rule: null,
          color: null,
          is_public_holiday: false,
          country_code: null,
          class_id: null,
          created_by: '',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          meeting_url: e.metadata?.meeting_url ?? null,
          meeting_platform: e.meetingPlatform ?? null,
          sync_to_calendar: e.syncToCalendar ?? false,
          reminder_enabled: e.reminderEnabled ?? false,
          reminder_hours_before: e.reminderHoursBefore ?? null,
        };
      }) as CalendarEvent[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCalendarSettings() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['calendar_settings', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return calendarApi.fetchCalendarSettings(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export {
  useCreateCalendarEvent,
  useUpdateCalendarEvent,
  useDeleteCalendarEvent,
} from './useCalendarEventMutations';

export function useStudentUpcomingEvents(
  studentId: string,
  limit: number = 10,
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['student_upcoming_events', studentId, limit],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];
      return calendarApi.fetchStudentUpcomingEvents(
        studentId,
        profile.tenant_id,
        limit,
      ) as unknown as CalendarEvent[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

export function useSaveCalendarSettings() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (settings: {
      weekend_days: number[];
      work_week_start: number;
      academic_year_start_month: number;
    }) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');

      await requirePermission(profile.id, 'update', 'calendar_settings');

      await calendarApi.saveCalendarSettings(profile.tenant_id, settings);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'calendar_settings.updated',
        entityType: 'calendar_settings',
        details: { settings },
      });
    },
    onSuccess: () => {
      toast.success('Calendar settings saved');
      return queryClient.invalidateQueries({ queryKey: ['calendar_settings'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });
}

export function useEventAttendees(eventId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['event_attendees', eventId, profile?.tenant_id],
    queryFn: async () => {
      if (!eventId || !profile?.tenant_id) return [];
      return calendarApi.fetchEventAttendees(
        eventId,
        profile.tenant_id,
      ) as unknown as EventAttendee[];
    },
    enabled: !!eventId && !!profile?.tenant_id,
  });
}

export function useAddEventAttendees() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      eventId,
      attendees,
    }: {
      eventId: string;
      attendees: Omit<
        EventAttendee,
        'id' | 'event_id' | 'tenant_id' | 'created_at' | 'updated_at'
      >[];
    }) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error('Not authenticated');

      await requirePermission(profile.id, 'update', 'calendar_events', eventId);

      await backendApi.post(`/calendar/events/${eventId}/attendees`, {
        attendees,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: 'event_attendees.added',
        entityType: 'event_attendee',
        details: { eventId, count: attendees.length },
      });
    },
    onSuccess: () => {
      toast.success('Attendees added successfully');
      return queryClient.invalidateQueries({ queryKey: ['event_attendees'] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to add attendees: ${error.message}`);
    },
  });
}
