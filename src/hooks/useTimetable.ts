import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type TimetableSlot = Database["public"]["Tables"]["timetable_slots"]["Row"];
type TimetableSlotInsert = Database["public"]["Tables"]["timetable_slots"]["Insert"];

export interface TimetableSlotWithDetails extends TimetableSlot {
  class_sections: {
    name: string;
    programs: {
      name: string;
    } | null;
  } | null;
  courses: {
    name: string;
    code: string;
  } | null;
  profiles: {
    full_name: string;
    email: string;
  } | null;
}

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
      return data as unknown as TimetableSlotWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get timetable for a specific class (weekly view)
 */
export function useClassTimetable(classSectionId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_timetable", classSectionId],
    queryFn: async () => {
      if (!classSectionId) return [];

      const { data, error } = await supabase
        .from("timetable_slots")
        .select(`
          *,
          courses(name, code, credits),
          profiles(full_name, email)
        `)
        .eq("class_section_id", classSectionId)
        .order("day_of_week")
        .order("start_time");

      if (error) throw error;
      return data;
    },
    enabled: !!classSectionId,
  });
}

/**
 * Get timetable for a specific teacher
 */
export function useTeacherTimetable(teacherId: string) {
  return useQuery({
    queryKey: ["teacher_timetable", teacherId],
    queryFn: async () => {
      if (!teacherId) return [];

      const { data, error } = await supabase
        .from("timetable_slots")
        .select(`
          *,
          class_sections(name, programs(name)),
          courses(name, code)
        `)
        .eq("teacher_id", teacherId)
        .order("day_of_week")
        .order("start_time");

      if (error) throw error;
      return data;
    },
    enabled: !!teacherId,
  });
}

/**
 * Create timetable slot
 */
export function useCreateTimetableSlot() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: TimetableSlotInsert) => {
      // Check for conflicts before creating
      const conflicts = await checkSlotConflicts(data);
      
      if (conflicts.length > 0) {
        throw new Error(`Conflict detected: ${conflicts[0]}`);
      }

      const { data: result, error } = await supabase
        .from("timetable_slots")
        .insert(data)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create timetable slot");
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

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TimetableSlot> }) => {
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

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("timetable_slots")
        .delete()
        .eq("id", id);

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

  return useMutation({
    mutationFn: async (slots: TimetableSlotInsert[]) => {
      // Check all slots for conflicts
      for (const slot of slots) {
        const conflicts = await checkSlotConflicts(slot);
        if (conflicts.length > 0) {
          throw new Error(`Conflict in slot: ${conflicts[0]}`);
        }
      }

      const { data, error } = await supabase
        .from("timetable_slots")
        .insert(slots)
        .select();

      if (error) throw error;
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

      // Get existing slots for class and teacher on this day
      const dayNum = typeof dayOfWeek === 'string' ? parseInt(dayOfWeek) : dayOfWeek;
      
      const { data: classSlots } = await supabase
        .from("timetable_slots")
        .select("start_time, end_time")
        .eq("class_section_id", classSectionId)
        .eq("day_of_week", dayNum);

      const { data: teacherSlots } = await supabase
        .from("timetable_slots")
        .select("start_time, end_time")
        .eq("teacher_id", teacherId)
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

export const DAYS_OF_WEEK = [
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
];

export const STANDARD_PERIODS = [
  { start_time: "08:00", end_time: "08:40", label: "Period 1 (8:00 - 8:40)" },
  { start_time: "08:40", end_time: "09:20", label: "Period 2 (8:40 - 9:20)" },
  { start_time: "09:20", end_time: "10:00", label: "Period 3 (9:20 - 10:00)" },
  { start_time: "10:00", end_time: "10:20", label: "Break (10:00 - 10:20)" },
  { start_time: "10:20", end_time: "11:00", label: "Period 4 (10:20 - 11:00)" },
  { start_time: "11:00", end_time: "11:40", label: "Period 5 (11:00 - 11:40)" },
  { start_time: "11:40", end_time: "12:20", label: "Period 6 (11:40 - 12:20)" },
  { start_time: "12:20", end_time: "13:00", label: "Lunch (12:20 - 13:00)" },
  { start_time: "13:00", end_time: "13:40", label: "Period 7 (13:00 - 13:40)" },
  { start_time: "13:40", end_time: "14:20", label: "Period 8 (13:40 - 14:20)" },
];
