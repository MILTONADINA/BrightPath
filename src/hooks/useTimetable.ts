/**
 * Timetable Hooks
 *
 * Comprehensive hooks for timetable management including:
 * - Entry CRUD operations
 * - Class, teacher, and student timetable views
 * - Conflict detection
 * - Available slot finding
 *
 * Best Practices:
 * - All database operations abstracted to API layer
 * - Proper TypeScript types exported from API
 * - Authorization and audit logging in mutation functions
 * - Consistent error handling with toast notifications
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as timetableApi from "@/lib/api/timetable";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

// Re-export types from API
export type {
  TimetableEntryWithDetails,
  TimetableEntryFormData,
  ConflictCheckInput,
  AvailableSlot,
} from "@/lib/api/timetable";

// Re-export constants and utilities from API
export {
  DAYS_OF_WEEK,
  PERIOD_OPTIONS,
  STANDARD_PERIODS,
  dayNumberToName,
  dayNameToNumber,
} from "@/lib/api/timetable";

// Backward compatibility aliases
export type TimetableSlotWithDetails = timetableApi.TimetableEntryWithDetails;
export type TimetableSlotFormData = timetableApi.TimetableEntryFormData;

// Extended types for queries with relations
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

// ============================================================================
// TIMETABLE ENTRY QUERIES
// ============================================================================

/**
 * Get timetable entries for a school/tenant with optional filters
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
      return timetableApi.fetchTimetableEntries({
        classId,
        teacherId,
        dayOfWeek,
      });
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
      return timetableApi.fetchClassTimetable(classId);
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
      return timetableApi.fetchTeacherTimetable(userId);
    },
    enabled: !!userId && !!profile?.tenant_id,
  });
}

/**
 * Get timetable for a specific student (via their class enrollment)
 */
export function useStudentTimetable(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_timetable", studentId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      // Get student's class from enrollment
      const classSectionId = await timetableApi.getStudentClassSectionId(
        studentId,
        profile.tenant_id
      );

      if (!classSectionId) return [];

      // Fetch class timetable
      return timetableApi.fetchClassTimetable(classSectionId);
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

// ============================================================================
// TIMETABLE ENTRY MUTATIONS
// ============================================================================

/**
 * Create timetable entry with conflict detection, authorization, and audit logging
 */
export function useCreateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<timetableApi.TimetableEntryFormData, "tenant_id" | "id">) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_entries");

      // Check for conflicts before creating
      const conflicts = await timetableApi.checkSlotConflicts({
        tenantId: profile.tenant_id,
        class_section_id: data.class_section_id,
        subject_id: data.subject_id,
        teacher_id: data.teacher_id,
        room: data.room,
        day_of_week: data.day_of_week,
        start_time: data.start_time,
        end_time: data.end_time,
      });

      if (conflicts.length > 0) {
        throw new Error(`Conflict detected: ${conflicts[0]}`);
      }

      const result = await timetableApi.createTimetableEntry(data, profile.tenant_id);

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
        prodConsole.error("Failed to log audit event:", err);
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
 * Update timetable entry with conflict detection, authorization, and audit logging
 */
export function useUpdateTimetableSlot() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<timetableApi.TimetableEntryFormData> }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "timetable_entries", id);

      // Check for conflicts if time/day/teacher is changing
      if (data.start_time || data.end_time || data.day_of_week || data.teacher_id || data.class_section_id) {
        // Get current entry data to merge
        const currentEntries = await timetableApi.fetchTimetableEntries({});
        const currentEntry = currentEntries.find((e) => e.id === id);

        if (currentEntry) {
          const conflicts = await timetableApi.checkSlotConflicts({
            tenantId: profile.tenant_id,
            class_section_id: data.class_section_id || currentEntry.class_section_id,
            subject_id: data.subject_id || currentEntry.subject_id,
            teacher_id: data.teacher_id || currentEntry.teacher_id,
            room: data.room ?? currentEntry.room,
            day_of_week: data.day_of_week || currentEntry.day_of_week,
            start_time: data.start_time || currentEntry.start_time,
            end_time: data.end_time || currentEntry.end_time,
            excludeEntryId: id,
          });

          if (conflicts.length > 0) {
            throw new Error(`Conflict detected: ${conflicts[0]}`);
          }
        }
      }

      const result = await timetableApi.updateTimetableEntry(id, data);

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_timetable_entry",
        entity_type: "timetable_entry",
        entity_id: id,
        new_values: { day_of_week: data.day_of_week },
        metadata: {
          description: `Timetable entry updated`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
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
    onError: (error: Error) => {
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
      return timetableApi.deleteTimetableEntry(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable_entries"] });
      queryClient.invalidateQueries({ queryKey: ["class_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["teacher_timetable"] });
      queryClient.invalidateQueries({ queryKey: ["student_timetable"] });
      toast.success("Timetable entry deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete entry: ${error.message}`);
    },
  });
}

/**
 * Bulk create timetable entries with conflict detection and audit logging
 */
export function useBulkCreateTimetableSlots() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entries: Omit<timetableApi.TimetableEntryFormData, "tenant_id" | "id">[]) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "timetable_entries");

      // Check all entries for conflicts
      for (const entry of entries) {
        const conflicts = await timetableApi.checkSlotConflicts({
          tenantId: profile.tenant_id,
          class_section_id: entry.class_section_id,
          subject_id: entry.subject_id,
          teacher_id: entry.teacher_id,
          room: entry.room,
          day_of_week: entry.day_of_week,
          start_time: entry.start_time,
          end_time: entry.end_time,
        });

        if (conflicts.length > 0) {
          throw new Error(`Conflict in entry: ${conflicts[0]}`);
        }
      }

      const results = await timetableApi.bulkCreateTimetableEntries(entries, profile.tenant_id);

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "bulk_create_timetable_entries",
        entity_type: "timetable_entry",
        metadata: {
          entry_count: results.length,
          class_ids: [...new Set(entries.map((e) => e.class_section_id))],
          description: `Bulk created ${results.length} timetable entry(ies)`,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

      return results;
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
// AVAILABLE SLOTS
// ============================================================================

/**
 * Get available time slots (no conflicts)
 */
export function useAvailableSlots(
  classId: string,
  teacherId: string,
  dayOfWeek: string | number,
  _date?: string // Kept for backward compatibility
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_slots", classId, teacherId, dayOfWeek, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return timetableApi.fetchAvailableSlots(
        profile.tenant_id,
        classId,
        teacherId,
        dayOfWeek
      );
    },
    enabled: !!classId && !!teacherId && !!dayOfWeek && !!profile?.tenant_id,
  });
}
