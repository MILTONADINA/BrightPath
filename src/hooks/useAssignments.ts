/**
 * useAssignments Hook
 * Complete CRUD operations for assignments and submissions
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as assignmentsApi from "@/lib/api/assignments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import type { AssignmentStatus } from "@/types/database";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { AssignmentWithDetails, SubmissionWithDetails, AssignmentFormData, SubmissionFormData, GradeSubmissionData } from "@/lib/api/assignments";

// ============================================
// Teacher Hooks - Assignment CRUD
// ============================================

export function useTeacherAssignments(options?: { courseId?: string; classId?: string; termId?: string; status?: AssignmentStatus }) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["teacher-assignments", profile?.tenant_id, options],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return assignmentsApi.fetchTeacherAssignmentsWithTenant(profile.tenant_id, options);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAssignment(assignmentId: string) {
  return useQuery({
    queryKey: ["assignment", assignmentId],
    queryFn: async () => {
      if (!assignmentId) return null;
      return assignmentsApi.fetchAssignmentWithFiles(assignmentId);
    },
    enabled: !!assignmentId,
  });
}

export function useCreateAssignment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: assignmentsApi.AssignmentFormData) => {
      if (!profile?.id || !profile?.tenant_id || !profile?.school_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "assignments");

      const result = await assignmentsApi.createAssignmentWithContext(data, {
        tenantId: profile.tenant_id, schoolId: profile.school_id, createdBy: profile.id
      });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.created", entityType: "assignment", entityId: result?.id,
        details: { title: data.title },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success("Assignment created successfully");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useUpdateAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: Partial<assignmentsApi.AssignmentFormData> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignments", id);

      const result = await assignmentsApi.updateAssignment(id, data);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.updated", entityType: "assignment", entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
      toast.success("Assignment updated successfully");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function usePublishAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignments", assignmentId);

      const result = await assignmentsApi.publishAssignment(assignmentId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.published", entityType: "assignment", entityId: assignmentId,
        details: { published: true },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
      toast.success("Assignment published successfully");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useCloseAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignments", assignmentId);

      const result = await assignmentsApi.closeAssignment(assignmentId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.closed", entityType: "assignment", entityId: assignmentId,
        details: { closed: true },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
      toast.success("Assignment closed");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useDeleteAssignment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "assignments", assignmentId);

      const result = await assignmentsApi.deleteAssignment(assignmentId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.deleted", entityType: "assignment", entityId: assignmentId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success("Assignment deleted");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

// ============================================
// Teacher Hooks - Submission Management
// ============================================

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
      queryClient.invalidateQueries({ queryKey: ["submission", variables.submission_id] });
      queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      toast.success("Submission graded successfully");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useReturnSubmission() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ submissionId, feedback }: { submissionId: string; feedback?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignment_submissions", submissionId);

      const result = await assignmentsApi.returnSubmissionWithFeedback(submissionId, feedback);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "submission.returned", entityType: "assignment_submission", entityId: submissionId,
        details: { returned: true },
      });

      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["submission", data.id] });
      queryClient.invalidateQueries({ queryKey: ["assignment-submissions"] });
      toast.success("Submission returned to student");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

// ============================================
// Student Hooks
// ============================================

export function useStudentAssignmentsHook(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student-assignments", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];
      return assignmentsApi.fetchStudentAssignmentsWithSubmissions(studentId, profile.tenant_id);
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

      const result = await assignmentsApi.submitAssignmentRPC(data);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.submitted", entityType: "assignment_submission",
        details: { assignmentId: data.assignment_id },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["student-submission", variables.assignment_id, variables.student_id] });
      queryClient.invalidateQueries({ queryKey: ["student-assignments"] });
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

      return assignmentsApi.saveAssignmentDraft(data, profile.tenant_id);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["student-submission", variables.assignment_id, variables.student_id] });
      toast.success("Draft saved");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

// ============================================
// File Upload Hooks
// ============================================

export function useUploadAssignmentFile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ assignmentId, file }: { assignmentId: string; file: File }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignments", assignmentId);

      const fileName = `${Date.now()}_${file.name}`;
      const storagePath = `assignments/${assignmentId}/${fileName}`;

      const fileUrl = await assignmentsApi.uploadFileToStorage('assignments', storagePath, file);
      const result = await assignmentsApi.createAssignmentFileRecord(
        assignmentId, profile.tenant_id, profile.id,
        { name: file.name, type: file.type, size: file.size }, storagePath, fileUrl
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.file_uploaded", entityType: "assignment_file",
        details: { assignmentId, fileName: file.name },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["assignment", variables.assignmentId] });
      toast.success("File uploaded");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useUploadSubmissionFile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ submissionId, file }: { submissionId: string; file: File }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignment_submissions", submissionId);

      const fileName = `${Date.now()}_${file.name}`;
      const storagePath = `submissions/${submissionId}/${fileName}`;

      const fileUrl = await assignmentsApi.uploadFileToStorage('submissions', storagePath, file);
      const result = await assignmentsApi.createSubmissionFileRecord(
        submissionId, profile.tenant_id, profile.id,
        { name: file.name, type: file.type, size: file.size }, storagePath, fileUrl
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "submission.file_uploaded", entityType: "submission_file",
        details: { submissionId, fileName: file.name },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["submission", variables.submissionId] });
      queryClient.invalidateQueries({ queryKey: ["student-submission"] });
      toast.success("File uploaded");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useDeleteFile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ fileId, fileType, storagePath }: { fileId: string; fileType: "assignment" | "submission"; storagePath: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", fileType === "assignment" ? "assignment_files" : "submission_files", fileId);

      const bucket = fileType === "assignment" ? "assignments" : "submissions";
      await assignmentsApi.deleteFileFromStorage(bucket, storagePath);
      await assignmentsApi.deleteFileRecord(fileId, fileType);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: `${fileType}.file_deleted`, entityType: `${fileType}_file`, entityId: fileId,
        details: { deleted: true },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assignment"] });
      queryClient.invalidateQueries({ queryKey: ["submission"] });
      queryClient.invalidateQueries({ queryKey: ["student-submission"] });
      toast.success("File deleted");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

// ============================================
// Parent Hooks
// ============================================

export function useParentChildAssignments(childStudentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parent-child-assignments", childStudentId],
    queryFn: async () => {
      if (!childStudentId || !profile?.tenant_id) return [];
      return assignmentsApi.fetchParentChildAssignments(childStudentId, profile.tenant_id);
    },
    enabled: !!childStudentId && !!profile?.tenant_id,
  });
}

// ============================================
// Bulk Download Hook
// ============================================

export function useBulkDownloadSubmissions() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "read", "assignment_submissions");

      const data = await assignmentsApi.bulkDownloadSubmissions(assignmentId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "submissions.bulk_downloaded", entityType: "assignment",
        entityId: assignmentId, details: { downloaded: true },
      });

      const binaryString = atob(data.content);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) { bytes[i] = binaryString.charCodeAt(i); }
      const blob = new Blob([bytes], { type: data.content_type });

      const url = URL.createObjectURL(blob);
      const { downloadFile } = await import("@/lib/utils/download");
      downloadFile(url, data.filename);
      URL.revokeObjectURL(url);

      return data;
    },
    onSuccess: () => { toast.success("Download started"); },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}
