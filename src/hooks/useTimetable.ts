import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  TimetableSlotWithDetails,
  TimetableSlotFormData,
  DAYS_OF_WEEK,
  STANDARD_PERIODS,
} from "@/types/timetable";
import type { Database } from "@/integrations/supabase/types";

type TimetableSlotInsert = Database["public"]["Tables"]["timetable_slots"]["Insert"];

export type { TimetableSlotWithDetails } from "@/types/timetable";

// ============================================================================
// TIMETABLE SLOTS
// ============================================================================

/**
 * Get timetable slots for a school
 */
export function useTimetableSlots(
  classSectionId?: string,
  teacherId?: string,
  dayOfWeek?: string
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["timetable_slots", profile?.school_id, classSectionId, teacherId, dayOfWeek],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("timetable_slots")
        .select(`
          *,
          class_sections!inner(
            name,
            programs!inner(school_id, name)
          ),
          courses(name, code),
          profiles(full_name, email)
        `)
        .eq("class_sections.programs.school_id", profile.school_id);

      if (classSectionId) {
        query = query.eq("class_section_id", classSectionId);
      }

      if (teacherId) {
        query = query.eq("teacher_id", teacherId);
      }

      if (dayOfWeek) {
        query = query.eq("day_of_week", parseInt(dayOfWeek));
      }

      const { data, error } = await query.order("day_of_week").order("start_time");

      if (error) throw error;
      return data as TimetableSlotWithDetails[];
    },
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

/**
 * Get timetable for a specific class (weekly view)
 */
export function useClassTimetable(classSectionId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_timetable", classSectionId, profile?.tenant_id],
    queryFn: async () => {
      if (!classSectionId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("timetable_slots")
        .select(`
          *,
          courses(name, code, credits),
          profiles(full_name, email)
        `)
        .eq("class_section_id", classSectionId)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("start_time");

      if (error) throw error;
      return data;
    },
    enabled: !!classSectionId && !!profile?.tenant_id,
  });
}

/**
 * Get timetable for a specific teacher
 */
export function useTeacherTimetable(teacherId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher_timetable", teacherId, profile?.tenant_id],
    queryFn: async () => {
      if (!teacherId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("timetable_slots")
        .select(`
          *,
          class_sections(name, programs(name)),
          courses(name, code)
        `)
        .eq("teacher_id", teacherId)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("start_time");

      if (error) throw error;
      return data;
    },
    enabled: !!teacherId && !!profile?.tenant_id,
  });
}

/**
 * Get timetable for a specific student (via their class)
 */
export function useStudentTimetable(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_timetable", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      // Get student's class
      const { data: enrollment } = await supabase
        .from("enrollments")
        .select("class_section_id")
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment) return [];

      // Use class timetable
      const { data, error } = await supabase
        .from("timetable_slots")
        .select(`
          *,
          courses(name, code, credits),
          profiles(full_name, email),
          class_sections(name)
        `)
        .eq("class_section_id", enrollment.class_section_id)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("start_time");

      if (error) throw error;
      return data;
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Create timetable slot
 */
export function useCreateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<TimetableSlotInsert, "tenant_id">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_slots");

      // Check for conflicts before creating
      const conflicts = await checkSlotConflicts(data as TimetableSlotInsert);

      if (conflicts.length > 0) {
        throw new Error(`Conflict detected: ${conflicts[0]}`);
      }

      const { data: result, error } = await supabase
        .from("timetable_slots")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        } as TimetableSlotInsert)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create timetable slot");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_timetable_slot",
        entity_type: "timetable_slot",
        entity_id: result.id,
        description: `Timetable slot created for class ${data.class_section_id}`,
        metadata: {
          class_section_id: data.class_section_id,
          course_id: data.course_id,
          day_of_week: data.day_of_week,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_slots"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      toast.success("Timetable slot created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create slot: ${error.message}`);
    },
  });
}

/**
 * Update timetable slot
 */
export function useUpdateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TimetableSlotFormData> }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "timetable_slots", id);

      // Get old values for audit log
      const { data: oldSlot } = await supabase
        .from("timetable_slots")
        .select("class_section_id, course_id, day_of_week")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      // Check for conflicts if time/day/teacher is changing
      if (data.start_time || data.end_time || data.day_of_week || data.teacher_id) {
        // Get current slot data
        const { data: currentSlot } = await supabase
          .from("timetable_slots")
          .select(`
            id,
            class_section_id,
            course_id,
            teacher_id,
            room,
            day_of_week,
            start_time,
            end_time,
            created_at
          `)
          .eq("id", id)
          .maybeSingle();

        if (currentSlot) {
          const updatedSlot = { ...currentSlot, ...data };
          const conflicts = await checkSlotConflicts(updatedSlot as TimetableSlotInsert, id);

          if (conflicts.length > 0) {
            throw new Error(`Conflict detected: ${conflicts[0]}`);
          }
        }
      }

      const { data: result, error } = await supabase
        .from("timetable_slots")
        .update(data)
        .eq("id", id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Timetable slot not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_timetable_slot",
        entity_type: "timetable_slot",
        entity_id: id,
        description: `Timetable slot updated for class ${oldSlot?.class_section_id || 'Unknown'}`,
        old_values: oldSlot ? { day_of_week: oldSlot.day_of_week } : undefined,
        new_values: { day_of_week: result.day_of_week },
        metadata: {
          class_section_id: oldSlot?.class_section_id,
          course_id: oldSlot?.course_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_slots"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      toast.success("Timetable slot updated");
    },
    onError: (error) => {
      toast.error(`Failed to update slot: ${error.message}`);
    },
  });
}

/**
 * Delete timetable slot
 */
export function useDeleteTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      const { error } = await supabase
        .from("timetable_slots")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_slots"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      toast.success("Timetable slot deleted");
    },
    onError: (error) => {
      toast.error(`Failed to delete slot: ${error.message}`);
    },
  });
}

/**
 * Bulk create timetable slots
 */
export function useBulkCreateTimetableSlots() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (slots: Omit<TimetableSlotInsert, "tenant_id">[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_slots");

      // Check all slots for conflicts
      for (const slot of slots) {
        const conflicts = await checkSlotConflicts(slot as TimetableSlotInsert);
        if (conflicts.length > 0) {
          throw new Error(`Conflict in slot: ${conflicts[0]}`);
        }
      }

      // Add tenant_id to all slots
      const slotsWithTenant = slots.map(slot => ({
        ...slot,
        tenant_id: profile.tenant_id,
      })) as TimetableSlotInsert[];

      const { data, error } = await supabase
        .from("timetable_slots")
        .insert(slotsWithTenant)
        .select();

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "bulk_create_timetable_slots",
        entity_type: "timetable_slot",
        description: `Bulk created ${data.length} timetable slot(s)`,
        metadata: {
          slot_count: data.length,
          class_section_ids: [...new Set(slots.map(s => s.class_section_id))],
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["timetable_slots"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      toast.success(`${data.length} timetable slots created`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to create slots: ${error.message}`);
    },
  });
}

// ============================================================================
// CONFLICT DETECTION
// ============================================================================

/**
 * Check for timetable conflicts
 */
async function checkSlotConflicts(
  slot: TimetableSlotInsert,
  excludeSlotId?: string
): Promise<string[]> {
  const conflicts: string[] = [];

  // Check teacher conflicts (same teacher, same time, same day)
  if (slot.teacher_id) {
    let teacherQuery = supabase
      .from("timetable_slots")
      .select("*, class_sections(name)")
      .eq("teacher_id", slot.teacher_id)
      .eq("day_of_week", slot.day_of_week!)
      .or(`and(start_time.lte.${slot.start_time},end_time.gt.${slot.start_time}),and(start_time.lt.${slot.end_time},end_time.gte.${slot.end_time}),and(start_time.gte.${slot.start_time},end_time.lte.${slot.end_time})`);

    if (excludeSlotId) {
      teacherQuery = teacherQuery.neq("id", excludeSlotId);
    }

    const { data: teacherConflicts } = await teacherQuery;

    if (teacherConflicts && teacherConflicts.length > 0) {
      conflicts.push(
        `Teacher is already scheduled at this time in ${teacherConflicts[0].class_sections?.name}`
      );
    }
  }

  // Check class conflicts (same class, same time, same day)
  let classQuery = supabase
    .from("timetable_slots")
    .select("*, courses(name)")
    .eq("class_section_id", slot.class_section_id)
    .eq("day_of_week", slot.day_of_week!)
    .or(`and(start_time.lte.${slot.start_time},end_time.gt.${slot.start_time}),and(start_time.lt.${slot.end_time},end_time.gte.${slot.end_time}),and(start_time.gte.${slot.start_time},end_time.lte.${slot.end_time})`);

  if (excludeSlotId) {
    classQuery = classQuery.neq("id", excludeSlotId);
  }

  const { data: classConflicts } = await classQuery;

  if (classConflicts && classConflicts.length > 0) {
    conflicts.push(
      `Class already has ${classConflicts[0].courses?.name} scheduled at this time`
    );
  }

  // Check room conflicts if room is specified
  if (slot.room) {
    let roomQuery = supabase
      .from("timetable_slots")
      .select("*, class_sections(name)")
      .eq("room", slot.room)
      .eq("day_of_week", slot.day_of_week!)
      .or(`and(start_time.lte.${slot.start_time},end_time.gt.${slot.start_time}),and(start_time.lt.${slot.end_time},end_time.gte.${slot.end_time}),and(start_time.gte.${slot.start_time},end_time.lte.${slot.end_time})`);

    if (excludeSlotId) {
      roomQuery = roomQuery.neq("id", excludeSlotId);
    }

    const { data: roomConflicts } = await roomQuery;

    if (roomConflicts && roomConflicts.length > 0) {
      conflicts.push(
        `Room ${slot.room} is already occupied by ${roomConflicts[0].class_sections?.name}`
      );
    }
  }

  return conflicts;
}

/**
 * Get available time slots (no conflicts)
 */
export function useAvailableSlots(
  classSectionId: string,
  teacherId: string,
  dayOfWeek: string,
  date?: string
) {
  return useQuery({
    queryKey: ["available_slots", classSectionId, teacherId, dayOfWeek, date],
    queryFn: async () => {
      // Define standard school periods
      const periods = [
        { start: "08:00", end: "08:40", name: "Period 1" },
        { start: "08:40", end: "09:20", name: "Period 2" },
        { start: "09:20", end: "10:00", name: "Period 3" },
        { start: "10:00", end: "10:20", name: "Break" },
        { start: "10:20", end: "11:00", name: "Period 4" },
        { start: "11:00", end: "11:40", name: "Period 5" },
        { start: "11:40", end: "12:20", name: "Period 6" },
        { start: "12:20", end: "13:00", name: "Lunch" },
        { start: "13:00", end: "13:40", name: "Period 7" },
        { start: "13:40", end: "14:20", name: "Period 8" },
      ];

      // Get tenant_id from profile
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];
      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.id)
        .single();
      if (!profile?.tenant_id) return [];

      // Get existing slots for class and teacher on this day
      const dayNum = typeof dayOfWeek === 'string' ? parseInt(dayOfWeek) : dayOfWeek;

      const { data: classSlots } = await supabase
        .from("timetable_slots")
        .select("start_time, end_time")
        .eq("class_section_id", classSectionId)
        .eq("tenant_id", profile.tenant_id)
        .eq("day_of_week", dayNum);

      const { data: teacherSlots } = await supabase
        .from("timetable_slots")
        .select("start_time, end_time")
        .eq("teacher_id", teacherId)
        .eq("tenant_id", profile.tenant_id)
        .eq("day_of_week", dayNum);

      // Filter out occupied periods
      const availablePeriods = periods.filter((period) => {
        const isClassBusy = classSlots?.some(
          (slot) => slot.start_time === period.start && slot.end_time === period.end
        );
        const isTeacherBusy = teacherSlots?.some(
          (slot) => slot.start_time === period.start && slot.end_time === period.end
        );

        return !isClassBusy && !isTeacherBusy;
      });

      return availablePeriods;
    },
    enabled: !!classSectionId && !!teacherId && !!dayOfWeek,
  });
}

// ============================================================================
// UTILITIES
// ============================================================================

// Re-export from types
export { DAYS_OF_WEEK, STANDARD_PERIODS } from "@/types/timetable";
