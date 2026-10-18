/**
 * Teacher mutation hooks: materials, assessments, homework
 * Centralized for error handling, audit logging, testing
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  deleteCourseMaterial,
  uploadCourseMaterial,
  createTeacherAssessment,
  deleteTeacherAssessment,
  createHomeworkAssignment,
  type DeleteMaterialParams,
  type UploadMaterialParams,
  type UploadMaterialResult,
  type CreateAssessmentParams,
} from '@/lib/api/teacher';
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export type { DeleteMaterialParams, UploadMaterialParams, UploadMaterialResult, CreateAssessmentParams };

export function useDeleteCourseMaterial() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: DeleteMaterialParams) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Material deletion usually requires 'update' or 'delete' on 'course_material'
      await requirePermission(profile.id, "delete", "course_material");

      await deleteCourseMaterial(params);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course_material.deleted",
        entityType: "course_material",
        entityId: params.materialId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-materials'] });
      toast.success("Material deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useUploadCourseMaterial() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: UploadMaterialParams) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "course_material");

      const result = await uploadCourseMaterial(params);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "course_material.uploaded",
        entityType: "course_material",
        entityId: result?.id,
        details: { fileName: params.file.name, title: params.metadata.title },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-materials'] });
      toast.success("Material uploaded");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useCreateTeacherAssessment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: CreateAssessmentParams) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "assessment");

      const result = await createTeacherAssessment(params);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.created",
        entityType: "assessment",
        entityId: result?.id,
        details: { title: params.title, type: params.type },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-assessments'] });
      toast.success("Assessment created");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

export function useDeleteTeacherAssessment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (assessmentId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "assessment", assessmentId);

      await deleteTeacherAssessment(assessmentId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.deleted",
        entityType: "assessment",
        entityId: assessmentId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['teacher-assessments'] });
      toast.success("Assessment deleted");
    },
    onError: (error: Error) => toast.error(error.message),
  });
}

// ============================================================================
// HOMEWORK MUTATIONS
// ============================================================================

export function useCreateHomeworkAssignment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (homework: Parameters<typeof createHomeworkAssignment>[0]) => {
      if (!profile?.id) throw new Error("Not authenticated");

      const result = await createHomeworkAssignment(homework);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "homework.created",
        entityType: "homework_assignment",
        entityId: result?.id,
        details: { title: homework.title, classId: homework.class_id },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['homework-assignments'] });
      toast.success("Homework assignment created!");
    },
    onError: (error: Error) => toast.error(`Failed to create homework: ${error.message}`),
  });
}
