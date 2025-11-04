import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export interface CalendarEvent {
  id: string;
  tenant_id: string;
  title: string;
  description: string | null;
  event_type: "holiday" | "exam" | "term_start" | "term_end" | "meeting" | "sports" | "cultural" | "custom";
  start_date: string;
  end_date: string;
  is_recurring: boolean;
  recurrence_rule: string | null;
  color: string | null;
  is_public_holiday: boolean;
  country_code: string | null;
  class_section_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  meeting_url?: string | null;
  meeting_platform?: string | null;
  sync_to_calendar?: boolean;
  reminder_enabled?: boolean;
  reminder_hours_before?: number;
}

export interface EventAttendee {
  id: string;
  event_id: string;
  attendee_type: "all_staff" | "department" | "role" | "class" | "custom";
  department_id?: string | null;
  role?: "admin" | "exam_officer" | "finance" | "hod" | "owner" | "parent" | "principal" | "student" | "teacher" | "vendor" | null;
  class_section_id?: string | null;
  user_id?: string | null;
  tenant_id: string;
}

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
          attendees.map(a => ({
            ...a,
            event_id: eventId,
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
