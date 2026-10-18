/**
 * Schedule Creator Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchActiveTimetable,
  fetchScheduleCreatorClasses,
  fetchScheduleCreatorSubjects,
  fetchTimetableEntries,
  createScheduleEntry,
  type Timetable,
  type ScheduleClass,
  type ScheduleSubject,
  type ScheduleTeacher,
  type TimetableEntry,
  type CreateScheduleEntryInput,
} from "@/lib/api/scheduling";
import { fetchTimetableOptionTeachers } from "@/lib/api/scheduling/schedule-options";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type {
  Timetable,
  ScheduleClass,
  ScheduleSubject,
  ScheduleTeacher,
  TimetableEntry,
  CreateScheduleEntryInput,
};

/**
 * Hook to fetch active timetable
 */
export function useActiveTimetable() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["active-timetable", profile?.tenant_id],
    queryFn: () => fetchActiveTimetable(),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch classes for schedule creator
 */
export function useScheduleClasses() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["classes", profile?.tenant_id],
    queryFn: () => fetchScheduleCreatorClasses(),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch subjects for schedule creator
 */
export function useScheduleSubjects() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["subjects", profile?.tenant_id],
    queryFn: () => fetchScheduleCreatorSubjects(),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch teachers for schedule creator
 */
export function useScheduleTeachers(search = "") {
  const { profile } = useAuth();
  const normalizedSearch = search.trim();
  return useQuery({
    queryKey: ["timetable-teacher-options", profile?.tenant_id, normalizedSearch],
    queryFn: () => fetchTimetableOptionTeachers(normalizedSearch),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch timetable entries
 */
export function useScheduleEntries(timetableId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["timetable-entries", timetableId, profile?.tenant_id],
    queryFn: () => fetchTimetableEntries(timetableId!),
    enabled: !!timetableId && !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to create a timetable entry
 */
export function useCreateScheduleEntry(timetableId?: string) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: Omit<CreateScheduleEntryInput, "timetable_id">) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "timetable_entry");

      const result = await createScheduleEntry({
        ...data,
        timetable_id: timetableId!,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "timetable_entry.created",
        entityType: "timetable_entry",
        entityId: result?.id,
        details: {
          timetableId,
          classId: data.class_id,
          subjectId: data.subject_id,
        },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Schedule entry created successfully");
      return queryClient.invalidateQueries({ queryKey: ["timetable-entries"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entry: ${error.message}`);
    },
  });
}
