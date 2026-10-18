/**
 * useAssignments - Teacher CRUD operations
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as assignmentsApi from "@/lib/api/assignments";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { getErrorMessage } from "@/lib/error-utils";
import type { AssignmentStatus } from "@/types/database";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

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

      // tenant_id/created_by are server-derived from the JWT; passing them in the
      // body would be rejected by the backend's forbidNonWhitelisted ValidationPipe.
      // Signature is (tenantId, data) — the tenant arg is used only for routing/scope,
      // and `data` is the real CreateAssignmentDto payload that gets POSTed.
      const result = await assignmentsApi.createAssignmentWithContext(profile.tenant_id, data);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "assignment.created", entityType: "assignment", entityId: result?.id,
        details: { title: data.title },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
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
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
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
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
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
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["assignment", data.id] });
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["teacher-assignments"] });
      toast.success("Assignment deleted");
    },
    onError: (error: unknown) => { toast.error(getErrorMessage(error)); },
  });
}
