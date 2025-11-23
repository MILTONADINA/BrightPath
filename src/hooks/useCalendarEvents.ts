import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { CalendarEvent, EventAttendee } from "@/types/calendar";

// Re-export for backwards compatibility
export type { CalendarEvent, EventAttendee };

export function useCalendarEvents(startDate?: string, endDate?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["calendar_events", profile?.tenant_id, startDate, endDate],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("calendar_events")
        .select("id, tenant_id, title, description, event_type, start_date, end_date, is_recurring, recurrence_rule, color, is_public_holiday, country_code, class_section_id, created_by, created_at, updated_at, meeting_url, meeting_platform, sync_to_calendar, reminder_enabled, reminder_hours_before")
        .eq("tenant_id", profile.tenant_id);

      if (startDate) {
        query = query.gte("start_date", startDate);
      }
      if (endDate) {
        query = query.lte("end_date", endDate);
      }

      const { data, error } = await query.order("start_date");

      if (error) throw error;
      return (data || []) as CalendarEvent[];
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
        .select("id, tenant_id, country_code, weekend_days, work_week_start, academic_year_start_month, created_at, updated_at")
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
    mutationFn: async (event: Omit<CalendarEvent, "id" | "tenant_id" | "created_at" | "updated_at" | "created_by">) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      const { data, error } = await supabase
        .from("calendar_events")
        .insert({
          ...event,
          tenant_id: profile.tenant_id,
          created_by: profile.id,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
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

  return useMutation({
    mutationFn: async ({ id, ...updates }: Partial<CalendarEvent> & { id: string }) => {
      const { error } = await supabase
        .from("calendar_events")
        .update(updates)
        .eq("id", id);

      if (error) throw error;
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

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("calendar_events")
        .delete()
        .eq("id", id);

      if (error) throw error;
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
export function useStudentUpcomingEvents(studentId: string, limit: number = 10) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_upcoming_events", studentId, limit],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      // Get student's class
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("class_section_id")
        .eq("student_id", studentId)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return [];

      const today = new Date().toISOString().split("T")[0];

      // Get events for the class or general events
      const { data: events, error } = await supabase
        .from("calendar_events")
        .select(`
          id,
          title,
          description,
          event_type,
          start_date,
          end_date,
          color,
          meeting_url
        `)
        .eq("tenant_id", profile.tenant_id)
        .gte("start_date", today)
        .or(`class_section_id.eq.${enrollment.class_section_id},class_section_id.is.null`)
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
  return useQuery({
    queryKey: ["event_attendees", eventId],
    queryFn: async () => {
      if (!eventId) return [];

      const { data, error } = await supabase
        .from("calendar_event_attendees")
        .select("*")
        .eq("event_id", eventId);

      if (error) throw error;
      return (data || []) as EventAttendee[];
    },
    enabled: !!eventId,
  });
}

export function useAddEventAttendees() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ eventId, attendees }: {
      eventId: string;
      attendees: Omit<EventAttendee, "id" | "event_id" | "tenant_id" | "created_at">[]
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      const { error } = await supabase
        .from("calendar_event_attendees")
        .insert(
          attendees.map((a: any) => ({
            event_id: eventId,
            attendee_type: a.attendee_type || 'custom',
            user_id: a.user_id,
            status: a.status || 'pending',
            tenant_id: profile.tenant_id,
          }))
        );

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
