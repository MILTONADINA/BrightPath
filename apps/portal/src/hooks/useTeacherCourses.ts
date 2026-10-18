import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as timetableApi from "@/lib/api/timetable";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { Subject, ClassWithGrade } from "@/lib/api/timetable";

// Hook to get all subjects for a school (for assignment)
export function useAvailableSubjects() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_subjects", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return timetableApi.fetchAvailableSubjects(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

// Alias for backward compatibility
export const useAvailableCourses = useAvailableSubjects;

// Hook to get classes for a school
export function useAvailableClasses() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["available_classes", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return timetableApi.fetchAvailableClasses(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

// Hook to get teacher's assigned subjects via timetable_entries
// teacherId here is the user.id - we need to look up the staff record
export function useTeacherCourses(userId?: string) {
  return useQuery({
    queryKey: ["teacher_subjects", userId],
    queryFn: async () => {
      if (!userId) return [];
      return timetableApi.fetchTeacherSubjects(userId);
    },
    enabled: !!userId,
  });
}

// Alias for backward compatibility
export const useTeacherSubjects = useTeacherCourses;

// Hook to assign subjects to a teacher via timetable_entries
// Note: This requires a timetable to exist first
export function useAssignTeacherCourse() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      userId, // The user ID (not staff ID)
      subjectId, // Subject to assign (formerly courseId)
      classId, // Class to assign (formerly classSectionId)
      timetableId, // Required: parent timetable
    }: {
      userId: string;
      subjectId: string;
      classId: string;
      timetableId?: string;
    }) => {
      if (!profile?.id) throw new Error("Not authenticated");
      if (!userId || !subjectId || !classId) {
        throw new Error("User, subject, and class are required");
      }
      if (!profile?.tenant_id) {
        throw new Error("Tenant context required");
      }

      // Authorization check
      await requirePermission(profile.id, "update", "staff");

      const result = await timetableApi.assignTeacherToSubject(
        userId,
        subjectId,
        classId,
        profile.tenant_id,
        timetableId
      );

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "teacher.subject_assigned",
        entityType: "teacher_assignment",
        entityId: result?.id,
        details: { targetUserId: userId, subjectId, classId },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["teacher_subjects", variables.userId] });
      toast.success("Subject assigned to teacher. Update schedule in Timetable as needed.");
    },
    onError: (error: Error) => {
      toast.error(`Failed to assign subject: ${error.message}`);
    },
  });
}

// Alias for backward compatibility
export const useAssignTeacherSubject = useAssignTeacherCourse;
