import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import * as gradesApi from "@/lib/api/grades";
import { toast } from "sonner";
import { logGradeRelease, logGradeVerification, logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function useVerifyAsHOD() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      if (!user?.id) throw new Error("Not authenticated");
      if (!profile?.tenant_id) throw new Error("User profile not found");

      // Authorization check
      await requirePermission(user.id, "update", "grades");

      const data = await gradesApi.verifyAssessmentAsHOD(
        assessmentId,
        profile.tenant_id,
        user.id
      );

      // Log audit event
      await logGradeVerification(assessmentId, "hod", data.name || "Assessment");

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment verified as HOD");
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify: ${error.message}`);
    },
  });
}

export function useVerifyAsExamOfficer() {
  const queryClient = useQueryClient();
   const { user } = useAuth();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      if (!user?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(user.id, "update", "grades");

      const data = await gradesApi.verifyAssessmentAsExamOfficer(
        assessmentId,
        user.id
      );

      // Log audit event
      await logGradeVerification(assessmentId, "exam_officer", data.name || "Assessment");

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment verified by Exam Officer");
    },
    onError: (error: Error) => {
      toast.error(`Failed to verify: ${error.message}`);
    },
  });
}

export function useReleaseGrades() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      if (!user?.id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(user.id, "update", "grades");

      const data = await gradesApi.releaseGrades(assessmentId, user.id);

      // Log audit event for grade release
      await logGradeRelease(
        assessmentId,
        data.name || "Assessment",
        data.class_id
      );

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Grades released to students");
    },
    onError: (error: Error) => {
      toast.error(`Failed to release: ${error.message}`);
    },
  });
}

export function useRejectAssessment() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();

  return useMutation({
    mutationFn: async ({ assessmentId, reason }: { assessmentId: string; reason: string }) => {
      if (!user?.id) throw new Error("Not authenticated");
      if (!profile?.tenant_id) throw new Error("User profile not found");

      // Authorization check
      await requirePermission(user.id, "update", "grades");

      const result = await gradesApi.rejectAssessment(assessmentId, reason);

      // Audit log
      await logAuditEvent({
        userId: user.id,
        tenantId: profile.tenant_id,
        action: "assessment.rejected",
        entityType: "assessment",
        entityId: assessmentId,
        details: { reason },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment returned to teacher");
    },
    onError: (error: Error) => {
      toast.error(`Failed to reject: ${error.message}`);
    },
  });
}
