import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as calendarApi from "@/lib/api/calendar";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/backend-api";
import type { CalendarEvent, EventAttendee } from "@/types/calendar";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export for backwards compatibility
export type { CalendarEvent, EventAttendee };

export function useCalendarEvents(startDate?: string, endDate?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["calendar_events", profile?.tenant_id, startDate, endDate],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      // Backend derives tenantId from the JWT; sending it trips forbidNonWhitelisted (400).
      const params = new URLSearchParams();
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await backendApi.get<Array<{
        id: string; tenantId: string; title: string; description?: string;
        startDate: Date; endDate: Date; type: string; allDay?: boolean; location?: string;
      }> | { data: Array<{ id: string; tenantId: string; title: string; description?: string; startDate: Date; endDate: Date; type: string; allDay?: boolean; location?: string; }> }>(`/calendar/events?${params.toString()}`);

      const body = response.data as { data?: unknown } | unknown[];
      const events = (Array.isArray(body) ? body : (body?.data ?? [])) as Array<{
        id: string; tenantId: string; title: string; description?: string;
        startDate: Date; endDate: Date; type: string; allDay?: boolean; location?: string;
      }>;

      return events.map((e) => {
        const startDate = e.startDate instanceof Date ? e.startDate : new Date(e.startDate);
        const endDate = e.endDate instanceof Date ? e.endDate : new Date(e.endDate);
        return {
          id: e.id, tenant_id: e.tenantId, title: e.title, description: e.description || null,
          event_type: e.type, start_date: startDate.toISOString(), end_date: endDate.toISOString(),
          is_all_day: e.allDay ?? false, location: e.location ?? null,
          is_recurring: false, recurrence_rule: null, color: null, is_public_holiday: false,
          country_code: null, class_id: null, created_by: "", created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(), meeting_url: null, meeting_platform: null,
          sync_to_calendar: false, reminder_enabled: false, reminder_hours_before: null,
        };
      }) as CalendarEvent[];
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCalendarSettings() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["calendar_settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return calendarApi.fetchCalendarSettings(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (event: Omit<CalendarEvent, "id" | "tenant_id" | "created_at" | "updated_at" | "created_by">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "calendar_events");

      const recurrence = event.recurrence_rule
        ? (() => { try { return JSON.parse(event.recurrence_rule!); } catch { return undefined; } })()
        : undefined;
      // CreateCalendarEventDto whitelists only {title,description,startDate,
      // endDate,type,allDay,location,metadata} under forbidNonWhitelisted, so
      // tenantId (the backend derives it from the JWT) and recurrence must NOT
      // be top-level keys — sending them 400s the create. recurrence rides
      // inside the free-form metadata (R26-02).
      const backendEvent = {
        title: event.title, description: event.description || undefined,
        startDate: new Date(event.start_date), endDate: new Date(event.end_date),
        // R40-01: the backend CreateCalendarEventDto enum now accepts the full
        // set of event types the create dialog offers (incl. custom/term_start/
        // term_end/sports/cultural/assembly), so send the selected type as-is
        // instead of a lying narrow cast that misrepresented the runtime value.
        type: event.event_type,
        location: undefined,
        metadata: { created_by: profile.id, meeting_url: event.meeting_url || undefined, recurrence },
      };

      const response = await backendApi.post<{
        id: string; tenantId: string; title: string; description?: string; startDate: Date; endDate: Date; type: string;
      }>("/calendar/events", backendEvent);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "calendar_event.created", entityType: "calendar_event", entityId: response.data.id,
        details: { title: event.title, type: event.event_type },
      });

      const createdEvent: CalendarEvent = {
        id: response.data.id, tenant_id: response.data.tenantId, title: response.data.title,
        description: response.data.description || null, event_type: response.data.type,
        start_date: new Date(response.data.startDate).toISOString(), end_date: new Date(response.data.endDate).toISOString(),
        is_recurring: !!recurrence, recurrence_rule: recurrence ? JSON.stringify(recurrence) : null,
        color: null, is_public_holiday: false, country_code: null, class_id: null, created_by: profile.id,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        meeting_url: event.meeting_url || null, meeting_platform: event.meeting_platform || null,
        sync_to_calendar: event.sync_to_calendar || false, reminder_enabled: event.reminder_enabled || false,
        reminder_hours_before: event.reminder_hours_before || null,
      };
      return createdEvent;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_events"] });
      toast.success("Event created successfully");
    },
    onError: (error: Error) => { toast.error(`Failed to create event: ${error.message}`); },
  });
}

export function useUpdateCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CalendarEvent> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "calendar_events", id);

      const backendUpdates: Record<string, unknown> = {};
      if (updates.title) backendUpdates.title = updates.title;
      if (updates.description !== undefined) backendUpdates.description = updates.description;
      if (updates.event_type) backendUpdates.type = updates.event_type;
      if (updates.start_date) backendUpdates.startDate = new Date(updates.start_date);
      if (updates.end_date) backendUpdates.endDate = new Date(updates.end_date);
      if (updates.recurrence_rule) {
        try { backendUpdates.recurrence = JSON.parse(updates.recurrence_rule); } catch { /* skip invalid recurrence JSON */ }
      }

      await backendApi.put(`/calendar/events/${id}`, backendUpdates);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "calendar_event.updated", entityType: "calendar_event", entityId: id,
        details: { updates: Object.keys(updates) },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_events"] });
      toast.success("Event updated successfully");
    },
    onError: (error: Error) => { toast.error(`Failed to update event: ${error.message}`); },
  });
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "calendar_events", id);

      await backendApi.delete(`/calendar/events/${id}`);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "calendar_event.deleted", entityType: "calendar_event", entityId: id,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_events"] });
      toast.success("Event deleted successfully");
    },
    onError: (error: Error) => { toast.error(`Failed to delete event: ${error.message}`); },
  });
}

export function useStudentUpcomingEvents(studentId: string, limit: number = 10) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_upcoming_events", studentId, limit],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];
      return calendarApi.fetchStudentUpcomingEvents(studentId, profile.tenant_id, limit) as unknown as CalendarEvent[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

export function useSaveCalendarSettings() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (settings: { weekend_days: number[]; work_week_start: number; academic_year_start_month: number; }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "calendar_settings");

      await calendarApi.saveCalendarSettings(profile.tenant_id, settings);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "calendar_settings.updated", entityType: "calendar_settings",
        details: { settings },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_settings"] });
      toast.success("Calendar settings saved");
    },
    onError: (error: Error) => { toast.error(`Failed to save settings: ${error.message}`); },
  });
}

export function useEventAttendees(eventId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["event_attendees", eventId, profile?.tenant_id],
    queryFn: async () => {
      if (!eventId || !profile?.tenant_id) return [];
      return calendarApi.fetchEventAttendees(eventId, profile.tenant_id) as unknown as EventAttendee[];
    },
    enabled: !!eventId && !!profile?.tenant_id,
  });
}

export function useAddEventAttendees() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ eventId, attendees }: {
      eventId: string;
      attendees: Omit<EventAttendee, "id" | "event_id" | "tenant_id" | "created_at" | "updated_at">[];
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "calendar_events", eventId);

      await backendApi.post(`/calendar/events/${eventId}/attendees`, { attendees });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "event_attendees.added", entityType: "event_attendee",
        details: { eventId, count: attendees.length },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["event_attendees"] });
      toast.success("Attendees added successfully");
    },
    onError: (error: Error) => { toast.error(`Failed to add attendees: ${error.message}`); },
  });
}
