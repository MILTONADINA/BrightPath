/**
 * Assessments Manager Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchTermsForExamReports,
  fetchAssessmentsForManager,
  createAssessment,
  updateAssessment,
  deleteAssessment,
  bulkPublishAssessments,
  type TermForReports,
  type AssessmentForManager,
  type AssessmentFormData,
} from "@/lib/api/exams";

export type { TermForReports, AssessmentForManager, AssessmentFormData };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch terms for assessments manager
 */
export function useTermsForManager() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: () => fetchTermsForExamReports(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch assessments for manager
 */
export function useAssessmentsForManager(filterTermId?: string, filterType?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["assessments-manager", profile?.tenant_id, filterTermId, filterType],
    queryFn: () =>
      fetchAssessmentsForManager(profile!.tenant_id!, filterTermId, filterType),
    enabled: !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to create assessment
 */
export function useCreateAssessment(resetForm: () => void, closeDialog: () => void) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: AssessmentFormData) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "assessment");

      const result = await createAssessment(profile.tenant_id, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.created",
        entityType: "assessment",
        entityId: result?.id,
        details: { name: data.name, type: data.type },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments-manager"] });
      closeDialog();
      resetForm();
      toast.success("Assessment created successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to create: ${err.message}`);
    },
  });
}

/**
 * Hook to update assessment
 */
export function useUpdateAssessment(
  resetForm: () => void,
  closeDialog: () => void,
  clearEditing: () => void
) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: AssessmentFormData }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assessment", id);

      const result = await updateAssessment(profile.tenant_id, id, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.updated",
        entityType: "assessment",
        entityId: id,
        details: { updates: data },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments-manager"] });
      closeDialog();
      clearEditing();
      resetForm();
      toast.success("Assessment updated successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to update: ${err.message}`);
    },
  });
}

/**
 * Hook to delete assessment
 */
export function useDeleteAssessment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "assessment", id);

      const result = await deleteAssessment(profile.tenant_id, id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.deleted",
        entityType: "assessment",
        entityId: id,
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments-manager"] });
      toast.success("Assessment deleted");
    },
    onError: (err: Error) => {
      toast.error(`Failed to delete: ${err.message}`);
    },
  });
}

/**
 * Hook to bulk publish assessments
 */
export function useBulkPublishAssessments(clearSelection: () => void) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      // Check permission for first item as proxy or general update
      await requirePermission(profile.id, "update", "assessment");

      const result = await bulkPublishAssessments(profile.tenant_id, ids);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessments.bulk_published",
        entityType: "assessment",
        entityId: "bulk",
        details: { count: ids.length, ids },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["assessments-manager"] });
      clearSelection();
      toast.success("Assessments published successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to publish: ${err.message}`);
    },
  });
}
