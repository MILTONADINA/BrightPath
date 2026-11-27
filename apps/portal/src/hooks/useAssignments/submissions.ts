/**
 * useAssignments - Submissions and grading
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as assignmentsApi from "@/lib/api/assignments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useAssignmentSubmissions(assignmentId: string) {
  return useQuery({
    queryKey: ["assignment-submissions", assignmentId],
    queryFn: async () => {
      if (!assignmentId) return [];
      return assignmentsApi.fetchSubmissionsWithDetails(assignmentId);
    },
    enabled: !!assignmentId,
  });
}

export function useSubmission(submissionId: string) {
  return useQuery({
    queryKey: ["submission", submissionId],
    queryFn: async () => {
      if (!submissionId) return null;
      return assignmentsApi.fetchSubmissionWithDetails(submissionId);
    },
    enabled: !!submissionId,
  });
}

export function useGradeSubmission() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: assignmentsApi.GradeSubmissionData) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignment_submissions", data.submission_id);

      const result = await assignmentsApi.gradeSubmissionRPC(data);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "submission.graded", entityType: "assignment_submission", entityId: data.submission_id,
        details: { score: data.score },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["submission", variables.submission_id] });
      void queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      toast.success("Submission graded successfully");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useReturnSubmission() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      submissionId,
      score,
      feedback,
      baseResultVersion,
    }: {
      /** Journey attempt id. */
      submissionId: string;
      /** Feature 64 FR-009: a RETURN is a result version and carries the mark. */
      score: string | number;
      feedback?: string;
      baseResultVersion?: number;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignment_submissions", submissionId);

      const result = await assignmentsApi.returnSubmissionWithFeedback(submissionId, {
        score,
        feedback,
        baseResultVersion,
      });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "submission.returned", entityType: "assignment_submission", entityId: submissionId,
        details: { returned: true },
      });

      return result;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["submission", data.id] });
      void queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      toast.success("Submission returned to student");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useStudentAssignmentsHook(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-assignments", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];
      // One argument: tenant scope is server-side from the JWT. The extra one
      // was silently discarded.
      return assignmentsApi.fetchStudentAssignmentsWithSubmissions(studentId);
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

// Alias for backward compatibility
export const useStudentAssignments = useStudentAssignmentsHook;

export function useStudentSubmission(assignmentId: string, studentId: string) {
  return useQuery({
    queryKey: ["student-submission", assignmentId, studentId],
    queryFn: async () => {
      if (!assignmentId || !studentId) return null;
      return assignmentsApi.fetchStudentSubmission(assignmentId, studentId);
    },
    enabled: !!assignmentId && !!studentId,
  });
}

export function useSubmitAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: assignmentsApi.SubmissionFormData & { student_id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "assignment_submissions");

      // Pass (tenantId, assignmentId, payload) — the RPC declares all three, so
      // the assignmentId must come from data.assignment_id (not be undefined).
      const result = await assignmentsApi.submitAssignmentRPC(
        profile.tenant_id,
        data.assignment_id,
        {
          text_content: data.text_content,
          submission_notes: data.submission_notes,
        },
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.submitted", entityType: "assignment_submission",
        details: { assignmentId: data.assignment_id },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["student-submission", variables.assignment_id, variables.student_id] });
      void queryClient.invalidateQueries({ queryKey: ["student-assignments"] });
      toast.success("Assignment submitted successfully");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useSaveAssignmentDraft() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: assignmentsApi.SubmissionFormData & { student_id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "assignment_submissions");

      return assignmentsApi.saveAssignmentDraft(data.assignment_id, {
        text_content: data.text_content,
        submission_notes: data.submission_notes,
      });
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["student-submission", variables.assignment_id, variables.student_id] });
      toast.success("Draft saved");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}
