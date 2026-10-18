/**
 * useAssignments - File uploads, parent access, bulk download
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as assignmentsApi from "@/lib/api/assignments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export function useUploadAssignmentFile() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ assignmentId, file }: { assignmentId: string; file: File }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assignments", assignmentId);

      // Real backend presigned-URL flow (POST /files/upload-url → PUT → POST
      // /files/confirm). The confirm step associates the file with the parent
      // assignment via entityType/entityId — no dead /storage/upload or
      // /files/record route is involved.
      const result = await assignmentsApi.uploadFileToStorage(
        file,
        "assignment",
        assignmentId,
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.file_uploaded", entityType: "assignment_file",
        details: { assignmentId, fileName: file.name },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["assignment", variables.assignmentId] });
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

      // Real backend presigned-URL flow; the confirm step associates the file
      // with the parent submission via entityType/entityId.
      const result = await assignmentsApi.uploadFileToStorage(
        file,
        "submission",
        submissionId,
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "submission.file_uploaded", entityType: "submission_file",
        details: { submissionId, fileName: file.name },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["submission", variables.submissionId] });
      await queryClient.invalidateQueries({ queryKey: ["student-submission"] });
      toast.success("File uploaded");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useDeleteFile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ fileId, fileType }: { fileId: string; fileType: "assignment" | "submission"; storagePath?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", fileType === "assignment" ? "assignment_files" : "submission_files", fileId);

      // Real backend DELETE route (/assignments/files/:id or
      // /assignments/submissions/files/:id). Storage GC is handled
      // server-side — there is no generic /storage/delete proxy.
      await assignmentsApi.deleteFileRecord(fileId, fileType);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: `${fileType}.file_deleted`, entityType: `${fileType}_file`, entityId: fileId,
        details: { deleted: true },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assignment"] });
      await queryClient.invalidateQueries({ queryKey: ["submission"] });
      await queryClient.invalidateQueries({ queryKey: ["student-submission"] });
      toast.success("File deleted");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}

export function useParentChildAssignments(childStudentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["parent-child-assignments", childStudentId],
    queryFn: async () => {
      if (!childStudentId || !profile?.tenant_id) return [];
      return assignmentsApi.fetchParentChildAssignments(childStudentId);
    },
    enabled: !!childStudentId && !!profile?.tenant_id,
  });
}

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
