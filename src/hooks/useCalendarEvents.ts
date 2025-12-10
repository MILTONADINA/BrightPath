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
        .select(
          "id, tenant_id, title, description, event_type, start_date, end_date, is_recurring, recurrence_rule, color, is_public_holiday, country_code, class_section_id, created_by, created_at, updated_at, meeting_url, meeting_platform, sync_to_calendar, reminder_enabled, reminder_hours_before"
        )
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

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "create", "calendar_events");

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

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_calendar_event",
        entity_type: "calendar_event",
        entity_id: data.id,
        description: `Calendar event created: ${event.title || "Untitled"}`,
        metadata: {
          title: event.title,
          event_type: event.event_type,
          start_date: event.start_date,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<CalendarEvent> & { id: string }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant ID");
      }

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "update", "calendar_events", id);

      // Get old values for audit log
      const { data: oldEvent } = await supabase
        .from("calendar_events")
        .select("title, event_type")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("calendar_events")
        .update(updates)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Calendar event not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_calendar_event",
        entity_type: "calendar_event",
        entity_id: id,
        description: `Calendar event updated: ${oldEvent?.title || "Unknown"}`,
        old_values: oldEvent
          ? { title: oldEvent.title, event_type: oldEvent.event_type }
          : undefined,
        new_values: { title: result.title, event_type: result.event_type },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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

      // Check authorization
      const { requirePermission } = await import(
        "@/lib/authorization/checkPermissions"
      );
      await requirePermission(profile.id, "delete", "calendar_events", id);

      // Get event data before deletion for audit
      const { data: event } = await supabase
        .from("calendar_events")
        .select("title, event_type")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("calendar_events")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_calendar_event",
        entity_type: "calendar_event",
        entity_id: id,
        description: `Calendar event deleted: ${event?.title || "Unknown"}`,
        metadata: {
          title: event?.title,
          event_type: event?.event_type,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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
          `class_section_id.eq.${enrollment.class_section_id},class_section_id.is.null`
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

      const { error } = await supabase.from("calendar_event_attendees").insert(
        attendees.map((a) => ({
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
