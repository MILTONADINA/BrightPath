import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";

// Use the actual database table type
type TimetableEntryInsert = Database["public"]["Tables"]["timetable_entries"]["Insert"];

// Day of week mapping: database uses lowercase strings, code may use numbers
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
type DayName = typeof DAY_NAMES[number];

// Convert day number (1-7, Monday=1) to day name string
function dayNumberToName(dayNum: number): DayName {
  // Convert: 1=Monday, 2=Tuesday, ..., 7=Sunday
  if (dayNum === 7) return 'sunday';
  return DAY_NAMES[dayNum] || 'monday';
}

// Convert day name string to day number (1-7, Monday=1)
function dayNameToNumber(dayName: string): number {
  const index = DAY_NAMES.indexOf(dayName.toLowerCase() as DayName);
  if (index === -1) return 1; // Default to Monday
  return index === 0 ? 7 : index; // Sunday is 7, others are their index
}

// Extended types with relations for queries
export interface ClassBasic {
  id: string;
  name: string;
  grade_levels?: {
    name: string;
  } | null;
}

export interface SubjectBasic {
  id: string;
  name: string;
  code: string;
}

export interface ProfileBasic {
  id: string;
  full_name: string;
  email: string;
}

// Timetable entry with full details (for display)
export interface TimetableEntryWithDetails {
  id: string;
  class_section_id: string;
  subject_id: string;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string; // 'monday', 'tuesday', etc.
  period_number: number;
  start_time: string;
  end_time: string;
  timetable_id: string;
  tenant_id: string;
  created_at: string;
  updated_at: string;
  classes: ClassBasic | null;
  subjects: SubjectBasic | null;
  staff?: {
    id: string;
    profile_id: string | null;
    profiles?: ProfileBasic | null;
  } | null;
}

// Form data for creating/updating entries
export interface TimetableEntryFormData {
  timetable_id: string;
  class_section_id: string;
  subject_id: string | null;
  teacher_id: string | null;
  room: string | null;
  day_of_week: string; // 'monday', 'tuesday', etc.
  period_number: number;
  start_time: string;
  end_time: string;
}

// Re-export for backward compatibility
export type TimetableSlotWithDetails = TimetableEntryWithDetails;
export type TimetableSlotFormData = TimetableEntryFormData;

// ============================================================================
// TIMETABLE ENTRIES (formerly timetable_slots)
// ============================================================================

/**
 * Get timetable entries for a school/tenant
 */
export function useTimetableSlots(
  classId?: string,
  teacherId?: string,
  dayOfWeek?: string | number
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["timetable_entries", profile?.tenant_id, classId, teacherId, dayOfWeek],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      let query = supabase
        .from("timetable_entries")
        .select(`
          *,
          class_section:class_sections!inner(
            id,
            name,
            grade_levels(name)
          ),
          subjects(id, name, code),
          staff(
            id,
            profile_id,
            profiles(full_name, email)
          )
        `)
        .eq("tenant_id", profile.tenant_id);

      if (classId) {
        query = query.eq("class_section_id", classId);
      }

      if (teacherId) {
        query = query.eq("teacher_id", teacherId);
      }

      if (dayOfWeek !== undefined) {
        // Convert number to day name if needed
        const dayName = typeof dayOfWeek === 'number' 
          ? dayNumberToName(dayOfWeek) 
          : dayOfWeek.toLowerCase();
        query = query.eq("day_of_week", dayName);
      }

      const { data, error } = await query
        .order("period_number")
        .order("start_time");

      if (error) throw error;
      return (data || []) as TimetableEntryWithDetails[];
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Get timetable for a specific class (weekly view)
 */
export function useClassTimetable(classId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class_timetable", classId, profile?.tenant_id],
    queryFn: async () => {
      if (!classId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("timetable_entries")
        .select(`
          *,
          subjects(id, name, code),
          staff(
            id,
            profile_id,
            profiles(full_name, email)
          ),
          class_sections(id, name)
        `)
        .eq("class_section_id", classId)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("period_number")
        .order("start_time");

      if (error) throw error;
      return data || [];
    },
    enabled: !!classId && !!profile?.tenant_id,
  });
}

/**
 * Get timetable for a specific teacher
 * @param userId - The auth user ID (we'll look up the staff record)
 */
export function useTeacherTimetable(userId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher_timetable", userId, profile?.tenant_id],
    queryFn: async () => {
      if (!userId || !profile?.tenant_id) return [];

      // First, look up the staff record for this user
      const { data: staffRecord, error: staffError } = await supabase
        .from("staff")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (staffError) {
        console.warn("Error looking up staff record:", staffError);
        return [];
      }

      if (!staffRecord) {
        console.warn("No staff record found for user:", userId);
        return [];
      }

      // Now fetch timetable entries using the staff ID
      const { data, error } = await supabase
        .from("timetable_entries")
        .select(`
          id,
          class_id,
          subject_id,
          teacher_id,
          room,
          day_of_week,
          period_number,
          start_time,
          end_time,
          timetable_id,
          tenant_id,
          created_at,
          updated_at,
          classes(id, name),
          subjects(id, name, code)
        `)
        .eq("teacher_id", staffRecord.id)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("period_number")
        .order("start_time");

      if (error) throw error;

      return data || [];
    },
    enabled: !!userId && !!profile?.tenant_id,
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

      // Get student's class from enrollment
      const { data: enrollment } = await supabase
        .from("student_enrollments")
        .select("class_id")
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "active")
        .maybeSingle();

      if (!enrollment?.class_id) return [];

      // Use class timetable
      const { data, error } = await supabase
        .from("timetable_entries")
        .select(`
          *,
          subjects(id, name, code),
          staff(
            id,
            profile_id,
            profiles(full_name, email)
          ),
          class_sections(id, name)
        `)
        .eq("class_section_id", enrollment.class_section_id)
        .eq("tenant_id", profile.tenant_id)
        .order("day_of_week")
        .order("period_number")
        .order("start_time");

      if (error) throw error;
      return data || [];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

/**
 * Create timetable entry
 */
export function useCreateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<TimetableEntryInsert, "tenant_id" | "created_at" | "updated_at">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_entries");

      // Check for conflicts before creating
      const conflicts = await checkSlotConflicts(data as TimetableEntryInsert);

      if (conflicts.length > 0) {
        throw new Error(`Conflict detected: ${conflicts[0]}`);
      }

      const { data: result, error } = await supabase
        .from("timetable_entries")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
        } as TimetableEntryInsert)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create timetable entry");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_timetable_entry",
        entity_type: "timetable_entry",
        entity_id: result.id,
        metadata: {
          class_section_id: data.class_section_id,
          subject_id: data.subject_id,
          day_of_week: data.day_of_week,
          description: `Timetable entry created for class ${data.class_section_id}`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        console.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_entries"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["student_timetable"] });
      toast.success("Timetable entry created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entry: ${error.message}`);
    },
  });
}

/**
 * Update timetable entry
 */
export function useUpdateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<TimetableEntryFormData> }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "timetable_entries", id);

      // Get old values for audit log
      const { data: oldEntry } = await supabase
        .from("timetable_entries")
        .select("class_id, subject_id, day_of_week")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      // Check for conflicts if time/day/teacher is changing
      if (data.start_time || data.end_time || data.day_of_week || data.teacher_id) {
        // Get current entry data
        const { data: currentEntry } = await supabase
          .from("timetable_entries")
          .select(`
            id,
            class_id,
            subject_id,
            teacher_id,
            room,
            day_of_week,
            period_number,
            start_time,
            end_time
          `)
          .eq("id", id)
          .maybeSingle();

        if (currentEntry) {
          const updatedEntry = { ...currentEntry, ...data };
          const conflicts = await checkSlotConflicts(updatedEntry as TimetableEntryInsert, id);

          if (conflicts.length > 0) {
            throw new Error(`Conflict detected: ${conflicts[0]}`);
          }
        }
      }

      // Convert form data to database format, handling nulls
      // Note: subject_id is NOT NULL in database, so we only update if provided
      const updateData: Partial<TimetableEntryInsert> = {};
      if (data.timetable_id !== undefined) updateData.timetable_id = data.timetable_id;
      if (data.class_id !== undefined) updateData.class_id = data.class_id;
      if (data.subject_id !== undefined && data.subject_id !== null) updateData.subject_id = data.subject_id;
      if (data.teacher_id !== undefined) updateData.teacher_id = data.teacher_id || null;
      if (data.room !== undefined) updateData.room = data.room || null;
      if (data.day_of_week !== undefined) updateData.day_of_week = data.day_of_week;
      if (data.period_number !== undefined) updateData.period_number = data.period_number;
      if (data.start_time !== undefined) updateData.start_time = data.start_time;
      if (data.end_time !== undefined) updateData.end_time = data.end_time;

      const { data: result, error } = await supabase
        .from("timetable_entries")
        .update(updateData)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Timetable entry not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_timetable_entry",
        entity_type: "timetable_entry",
        entity_id: id,
        old_values: oldEntry ? { day_of_week: oldEntry.day_of_week } : undefined,
        new_values: { day_of_week: result.day_of_week },
        metadata: {
          class_id: oldEntry?.class_id,
          subject_id: oldEntry?.subject_id,
          description: `Timetable entry updated for class ${oldEntry?.class_id || 'Unknown'}`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        console.error("Failed to log audit event:", err);
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_entries"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["student_timetable"] });
      toast.success("Timetable entry updated");
    },
    onError: (error) => {
      toast.error(`Failed to update entry: ${error.message}`);
    },
  });
}

/**
 * Delete timetable entry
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
        .from("timetable_entries")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_entries"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["student_timetable"] });
      toast.success("Timetable entry deleted");
    },
    onError: (error) => {
      toast.error(`Failed to delete entry: ${error.message}`);
    },
  });
}

/**
 * Bulk create timetable entries
 */
export function useBulkCreateTimetableSlots() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entries: Omit<TimetableEntryInsert, "tenant_id" | "created_at" | "updated_at">[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_entries");

      // Check all entries for conflicts
      for (const entry of entries) {
        const conflicts = await checkSlotConflicts(entry as TimetableEntryInsert);
        if (conflicts.length > 0) {
          throw new Error(`Conflict in entry: ${conflicts[0]}`);
        }
      }

      // Add tenant_id to all entries
      const entriesWithTenant = entries.map(entry => ({
        ...entry,
        tenant_id: profile.tenant_id,
      })) as TimetableEntryInsert[];

      const { data, error } = await supabase
        .from("timetable_entries")
        .insert(entriesWithTenant)
        .select();

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "bulk_create_timetable_entries",
        entity_type: "timetable_entry",
        metadata: {
          entry_count: data.length,
          class_ids: [...new Set(entries.map(e => e.class_id))],
          description: `Bulk created ${data.length} timetable entry(ies)`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        console.error("Failed to log audit event:", err);
      });

      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["timetable_entries"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["student_timetable"] });
      toast.success(`${data.length} timetable entries created`);
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entries: ${error.message}`);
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
  entry: TimetableEntryInsert,
  excludeEntryId?: string
): Promise<string[]> {
  const conflicts: string[] = [];

  // Check teacher conflicts (same teacher, same time, same day)
  if (entry.teacher_id) {
    let teacherQuery = supabase
      .from("timetable_entries")
      .select("*, classes(id, name)")
      .eq("teacher_id", entry.teacher_id)
      .eq("day_of_week", entry.day_of_week!)
      .or(`and(start_time.lte.${entry.start_time},end_time.gt.${entry.start_time}),and(start_time.lt.${entry.end_time},end_time.gte.${entry.end_time}),and(start_time.gte.${entry.start_time},end_time.lte.${entry.end_time})`);

    if (excludeEntryId) {
      teacherQuery = teacherQuery.neq("id", excludeEntryId);
    }

    const { data: teacherConflicts } = await teacherQuery;

    if (teacherConflicts && teacherConflicts.length > 0) {
      conflicts.push(
        `Teacher is already scheduled at this time in ${teacherConflicts[0].class_sections?.name || 'another class'}`
      );
    }
  }

  // Check class conflicts (same class, same time, same day)
  let classQuery = supabase
    .from("timetable_entries")
    .select("*, subjects(id, name)")
    .eq("class_section_id", entry.class_section_id)
    .eq("day_of_week", entry.day_of_week!)
    .or(`and(start_time.lte.${entry.start_time},end_time.gt.${entry.start_time}),and(start_time.lt.${entry.end_time},end_time.gte.${entry.end_time}),and(start_time.gte.${entry.start_time},end_time.lte.${entry.end_time})`);

  if (excludeEntryId) {
    classQuery = classQuery.neq("id", excludeEntryId);
  }

  const { data: classConflicts } = await classQuery;

  if (classConflicts && classConflicts.length > 0) {
    conflicts.push(
      `Class already has ${classConflicts[0].subjects?.name || 'a subject'} scheduled at this time`
    );
  }

  // Check room conflicts if room is specified
  if (entry.room) {
    let roomQuery = supabase
      .from("timetable_entries")
      .select("*, classes(id, name)")
      .eq("room", entry.room)
      .eq("day_of_week", entry.day_of_week!)
      .or(`and(start_time.lte.${entry.start_time},end_time.gt.${entry.start_time}),and(start_time.lt.${entry.end_time},end_time.gte.${entry.end_time}),and(start_time.gte.${entry.start_time},end_time.lte.${entry.end_time})`);

    if (excludeEntryId) {
      roomQuery = roomQuery.neq("id", excludeEntryId);
    }

    const { data: roomConflicts } = await roomQuery;

    if (roomConflicts && roomConflicts.length > 0) {
      conflicts.push(
        `Room ${entry.room} is already occupied by ${roomConflicts[0].classes?.name || 'another class'}`
      );
    }
  }

  return conflicts;
}

/**
 * Get available time slots (no conflicts)
 */
export function useAvailableSlots(
  classId: string,
  teacherId: string,
  dayOfWeek: string | number,
  date?: string
) {
  return useQuery({
    queryKey: ["available_slots", classId, teacherId, dayOfWeek, date],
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

      // Convert day of week to string format
      const dayName = typeof dayOfWeek === 'number' 
        ? dayNumberToName(dayOfWeek) 
        : dayOfWeek.toLowerCase();

      // Get existing entries for class and teacher on this day
      const { data: classEntries } = await supabase
        .from("timetable_entries")
        .select("start_time, end_time")
        .eq("class_section_id", classId)
        .eq("tenant_id", profile.tenant_id)
        .eq("day_of_week", dayName);

      const { data: teacherEntries } = await supabase
        .from("timetable_entries")
        .select("start_time, end_time")
        .eq("teacher_id", teacherId)
        .eq("tenant_id", profile.tenant_id)
        .eq("day_of_week", dayName);

      // Filter out occupied periods
      const availablePeriods = periods.filter((period) => {
        const isClassBusy = classEntries?.some(
          (entry) => entry.start_time === period.start && entry.end_time === period.end
        );
        const isTeacherBusy = teacherEntries?.some(
          (entry) => entry.start_time === period.start && entry.end_time === period.end
        );

        return !isClassBusy && !isTeacherBusy;
      });

      return availablePeriods;
    },
    enabled: !!classId && !!teacherId && !!dayOfWeek,
  });
}

// ============================================================================
// UTILITIES
// ============================================================================

// Re-export day conversion utilities
export { dayNumberToName, dayNameToNumber };

// Re-export constants for backward compatibility
export const DAYS_OF_WEEK = [
  { value: "monday", label: "Monday" },
  { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" },
  { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" },
  { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
] as const;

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
] as const;
