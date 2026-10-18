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

      // Approve the assessment. The backend derives the actor/tenant from the
      // JWT (req.user.sub); the body only carries the approval decision.
      await gradesApi.verifyAssessmentAsHOD(assessmentId, true);

      // Log audit event
      await logGradeVerification(assessmentId, "hod", "Assessment");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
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

      // Approve the assessment; the server derives the actor from req.user.sub.
      await gradesApi.verifyAssessmentAsExamOfficer(assessmentId, true);

      // Log audit event
      await logGradeVerification(assessmentId, "exam_officer", "Assessment");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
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

      // releaseGrades returns void; derive nothing from its result.
      await gradesApi.releaseGrades(assessmentId);

      // Log audit event for grade release
      await logGradeRelease(assessmentId, "Assessment");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments"] });
      toast.success("Assessment returned to teacher");
    },
    onError: (error: Error) => {
      toast.error(`Failed to reject: ${error.message}`);
    },
  });
}
