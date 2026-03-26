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
  fetchScheduleCreatorTeachers,
  fetchTimetableEntries,
  createTimetableEntry,
  type ActiveTimetable,
  type ClassOption,
  type SubjectOption,
  type TeacherOption,
  type TimetableEntry,
  type TimetableEntryInput,
} from "@/lib/api/scheduling";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type {
  ActiveTimetable,
  ClassOption,
  SubjectOption,
  TeacherOption,
  TimetableEntry,
  TimetableEntryInput,
};

/**
 * Hook to fetch active timetable
 */
export function useActiveTimetable() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["active-timetable", profile?.tenant_id],
    queryFn: () => fetchActiveTimetable(profile!.tenant_id!),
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
    queryFn: () => fetchScheduleCreatorClasses(profile!.tenant_id!),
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
    queryFn: () => fetchScheduleCreatorSubjects(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch teachers for schedule creator
 */
export function useScheduleTeachers() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["staff-teachers", profile?.tenant_id],
    queryFn: () => fetchScheduleCreatorTeachers(profile!.tenant_id!),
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
    queryFn: () => fetchTimetableEntries(profile!.tenant_id!, timetableId!),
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
    mutationFn: async (data: TimetableEntryInput) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "create", "timetable_entry");

      const result = await createTimetableEntry(profile.tenant_id, timetableId!, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "timetable_entry.created",
        entityType: "timetable_entry",
        entityId: result?.id,
        details: { timetableId, classId: data.classId, subjectId: data.subjectId },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable-entries"] });
      toast.success("Schedule entry created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entry: ${error.message}`);
    },
  });
}
