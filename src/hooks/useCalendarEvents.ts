import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { backendApi } from "@/lib/backend-api";
import { prodConsole } from "@/lib/logger";
import type { CalendarEvent, EventAttendee } from "@/types/calendar";

// Re-export for backwards compatibility
export type { CalendarEvent, EventAttendee };

export function useCalendarEvents(startDate?: string, endDate?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["calendar_events", profile?.tenant_id, startDate, endDate],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const params = new URLSearchParams({
        tenantId: profile.tenant_id,
      });
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);

      const response = await backendApi.get<Array<{
        id: string;
        tenantId: string;
        title: string;
        description?: string;
        startDate: Date;
        endDate: Date;
        type: string;
      }>>(`/calendar/events?${params.toString()}`);

      // Backend returns CalendarEvent[] with Date objects, map to frontend format
      return response.data.map((e) => {
        const startDate = e.startDate instanceof Date ? e.startDate : new Date(e.startDate);
        const endDate = e.endDate instanceof Date ? e.endDate : new Date(e.endDate);
        return {
          id: e.id,
          tenant_id: e.tenantId,
          title: e.title,
          description: e.description || null,
          event_type: e.type,
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
          is_recurring: false,
          recurrence_rule: null,
          color: null,
          is_public_holiday: false,
          country_code: null,
          class_id: null,
          created_by: "",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          meeting_url: null,
          meeting_platform: null,
          sync_to_calendar: false,
          reminder_enabled: false,
          reminder_hours_before: null,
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

      const { data, error } = await supabase
        .from("country_calendar_settings")
        .select(
          "id, tenant_id, country_code, weekend_days, work_week_start, academic_year_start_month, created_at, updated_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useCreateCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (
      event: Omit<
        CalendarEvent,
        "id" | "tenant_id" | "created_at" | "updated_at" | "created_by"
      >
    ) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant ID");
      }

      // Map frontend event format to backend format
      const backendEvent = {
        tenantId: profile.tenant_id,
        title: event.title,
        description: event.description || undefined,
        startDate: new Date(event.start_date),
        endDate: new Date(event.end_date),
        type: event.event_type as 'academic' | 'holiday' | 'exam' | 'event' | 'meeting',
        location: undefined, // Add if needed
        metadata: {
          created_by: profile.id,
          meeting_url: event.meeting_url || undefined,
        },
        recurrence: event.recurrence_rule
          ? JSON.parse(event.recurrence_rule)
          : undefined,
      };

      const response = await backendApi.post<{
        id: string;
        tenantId: string;
        title: string;
        description?: string;
        startDate: Date;
        endDate: Date;
        type: string;
      }>("/calendar/events", backendEvent);

      // Map backend response to frontend format
      const createdEvent: CalendarEvent = {
        id: response.data.id,
        tenant_id: response.data.tenantId,
        title: response.data.title,
        description: response.data.description || null,
        event_type: response.data.type,
        start_date: new Date(response.data.startDate).toISOString(),
        end_date: new Date(response.data.endDate).toISOString(),
        is_recurring: !!backendEvent.recurrence,
        recurrence_rule: backendEvent.recurrence
          ? JSON.stringify(backendEvent.recurrence)
          : null,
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
      };

      return createdEvent;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_events"] });
      toast.success("Event created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create event: ${error.message}`);
    },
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
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant ID");
      }

      // Map frontend updates to backend format
      const backendUpdates: Record<string, unknown> = {};
      if (updates.title) backendUpdates.title = updates.title;
      if (updates.description !== undefined)
        backendUpdates.description = updates.description;
      if (updates.event_type)
        backendUpdates.type = updates.event_type;
      if (updates.start_date)
        backendUpdates.startDate = new Date(updates.start_date);
      if (updates.end_date)
        backendUpdates.endDate = new Date(updates.end_date);
      if (updates.recurrence_rule)
        backendUpdates.recurrence = JSON.parse(updates.recurrence_rule);

      await backendApi.put(`/calendar/events/${id}`, backendUpdates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_events"] });
      toast.success("Event updated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update event: ${error.message}`);
    },
  });
}

export function useDeleteCalendarEvent() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant ID");
      }

      await backendApi.delete(`/calendar/events/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_events"] });
      toast.success("Event deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete event: ${error.message}`);
    },
  });
}

/**
 * Get upcoming events for a student
 */
export function useStudentUpcomingEvents(
  studentId: string,
  limit: number = 10
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_upcoming_events", studentId, limit],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      // Get student's class
      const { data: enrollment } = await supabase
        .from("student_enrollments")
        .select("class_id")
        .eq("student_id", studentId)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return [];

      const today = new Date().toISOString().split("T")[0];

      // Get events for the class or general events
      const { data: events, error } = await supabase
        .from("calendar_events")
        .select(
          `
          id,
          title,
          description,
          event_type,
          start_date,
          end_date,
          color,
          meeting_url
        `
        )
        .eq("tenant_id", profile.tenant_id)
        .gte("start_date", today)
        .or(
          `class_id.eq.${enrollment.class_id},class_id.is.null`
        )
        .order("start_date", { ascending: true })
        .limit(limit);

      if (error) throw error;
      return (events || []) as CalendarEvent[];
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
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      const { error } = await supabase
        .from("country_calendar_settings")
        .upsert({
          tenant_id: profile.tenant_id,
          country_code: profile.tenant_id, // Will get actual country code
          ...settings,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["calendar_settings"] });
      toast.success("Calendar settings saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });
}

export function useEventAttendees(eventId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["event_attendees", eventId, profile?.tenant_id],
    queryFn: async () => {
      if (!eventId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("calendar_event_attendees")
        .select("*")
        .eq("event_id", eventId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
      return (data || []) as EventAttendee[];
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
        "id" | "event_id" | "tenant_id" | "created_at" | "updated_at"
      >[];
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      // Use backend API for attendee management
      try {
        await backendApi.post(`/calendar/events/${eventId}/attendees`, { attendees });
      } catch (error) {
        prodConsole.error("Failed to add attendees:", error);
        throw error;
      }

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["event_attendees"] });
      toast.success("Attendees added successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to add attendees: ${error.message}`);
    },
  });
}
