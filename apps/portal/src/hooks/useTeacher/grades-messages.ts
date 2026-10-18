/**
 * Grade Entry Detail Page and Teacher Messages Page hooks
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchAssessmentDetail,
  fetchGradeRoster,
  saveGrades,
  fetchClassParents,
  fetchAllParents,
  fetchNotificationHistory,
  type AssessmentDetail,
  type GradeRosterData,
  type SaveGradeEntry,
  type ParentProfile,
  type NotificationHistoryItem,
} from '@/lib/api/teacher';
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export type { AssessmentDetail, GradeRosterData, SaveGradeEntry, ParentProfile, NotificationHistoryItem };

export function useAssessmentDetail(assessmentId: string | undefined) {
  return useQuery({
    queryKey: ['assessment-detail', assessmentId],
    queryFn: () => fetchAssessmentDetail(assessmentId!),
    enabled: !!assessmentId,
  });
}

export function useGradeRoster(
  assessmentId: string | undefined,
  classId: string | undefined,
  subjectId: string | undefined,
  tenantId: string | undefined
) {
  return useQuery({
    queryKey: ['grade-roster', assessmentId, classId, subjectId, tenantId],
    queryFn: () => fetchGradeRoster(tenantId!, assessmentId!, classId!, subjectId!),
    enabled: !!assessmentId && !!classId && !!subjectId && !!tenantId,
  });
}

export function useSaveGrades() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      tenantId: string;
      assessmentId: string;
      classId: string;
      subjectId: string;
      termId: string;
      enteredBy: string;
      maxMarks: number;
      grades: SaveGradeEntry[];
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Verify tenantId match
      if (params.tenantId !== profile.tenant_id) throw new Error("Tenant mismatch");

      await requirePermission(profile.id, "update", "assessment_result");

      const result = await saveGrades(
        params.tenantId,
        params.assessmentId,
        params.classId,
        params.subjectId,
        params.termId,
        params.enteredBy,
        params.maxMarks,
        params.grades
      );

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "grades.saved",
        entityType: "assessment_result",
        entityId: params.assessmentId,
        details: { count: params.grades.length, classId: params.classId },
      });
      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['grade-roster'] }),
        queryClient.invalidateQueries({ queryKey: ['grade-status'] }),
      ]);
      toast.success("Grades saved");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

// ============================================================================
// TEACHER MESSAGES PAGE - Hooks
// ============================================================================

export function useClassParents(classId: string | undefined, schoolId: string | undefined) {
  return useQuery({
    queryKey: ['class-parents', classId],
    queryFn: () => fetchClassParents(schoolId!, classId!),
    enabled: !!classId && !!schoolId,
  });
}

export function useAllParents(schoolId: string | undefined, enabled: boolean = true) {
  return useQuery({
    queryKey: ['all-parents', schoolId],
    queryFn: () => fetchAllParents(schoolId!),
    enabled: !!schoolId && enabled,
  });
}

export function useNotificationHistory(senderId: string | undefined) {
  return useQuery({
    queryKey: ['sent-notifications', senderId],
    queryFn: () => fetchNotificationHistory(senderId!),
    enabled: !!senderId,
  });
}
