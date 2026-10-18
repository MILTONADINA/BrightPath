/**
 * Exam Timetable Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchCurrentTermForExams,
  fetchCoursesForExams,
  fetchExamTimetableSlots,
  saveExamSlot,
  deleteExamSlot,
  type CurrentTerm,
  type CourseOption,
  type ExamSlotData,
  type ExamSlotInput,
} from "@/lib/api/exams";

export type { CurrentTerm, CourseOption, ExamSlotData, ExamSlotInput };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch current term
 */
export function useCurrentTermForExams() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["current-term", profile?.tenant_id],
    queryFn: () => fetchCurrentTermForExams(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch courses for exams
 */
export function useCoursesForExams() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["courses", profile?.tenant_id],
    queryFn: () => fetchCoursesForExams(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch exam timetable slots
 */
export function useExamTimetableSlots(termId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["exam-timetable", termId, profile?.tenant_id],
    queryFn: () => fetchExamTimetableSlots(profile!.tenant_id!, termId!),
    enabled: !!termId && !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to save exam slot (create or update)
 */
export function useSaveExamSlot(termId?: string, isEditing = false) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ slot, existingId }: { slot: ExamSlotInput; existingId?: string }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      const action = existingId ? "update" : "create";
      await requirePermission(profile.id, action, "exam_slot", existingId);

      const result = await saveExamSlot(profile.tenant_id, termId!, slot, existingId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: existingId ? "exam_slot.updated" : "exam_slot.created",
        entityType: "exam_slot",
        entityId: result?.id || existingId,
        details: { courseId: slot.courseId, date: slot.date },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["exam-timetable"] });
      toast.success(isEditing ? "Exam updated successfully" : "Exam added successfully");
    },
    onError: (error: Error) => {
      toast.error(`Operation failed: ${error.message}`);
    },
  });
}

/**
 * Hook to delete exam slot
 */
export function useDeleteExamSlot() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (examId: string) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "exam_slot", examId);

      const result = await deleteExamSlot(profile.tenant_id, examId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exam_slot.deleted",
        entityType: "exam_slot",
        entityId: examId,
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["exam-timetable"] });
      toast.success("Exam deleted successfully");
    },
    onError: (error: Error) => {
      toast.error(`Deletion failed: ${error.message}`);
    },
  });
}
