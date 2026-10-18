/**
 * Grading Rubrics Hook
 * Manages rubrics for standardized grading
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as rubricsApi from "@/lib/api/rubrics";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type {
  GradingRubric,
  RubricCriteria,
  RubricLevel,
  RubricWithDetails,
  RubricScoreWithDetails,
  SubmissionRubricScore,
} from "@/lib/api/rubrics";

// ==================== RUBRIC QUERIES ====================

export function useRubrics(options?: { activeOnly?: boolean }) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["rubrics", profile?.tenant_id, options?.activeOnly],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return rubricsApi.fetchRubrics(profile.tenant_id, options?.activeOnly);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useRubricDetails(rubricId: string) {
  return useQuery({
    queryKey: ["rubric-details", rubricId],
    queryFn: async () => {
      if (!rubricId) return null;
      return rubricsApi.fetchRubricDetails(rubricId);
    },
    enabled: !!rubricId,
  });
}

// ==================== RUBRIC MUTATIONS ====================

type CreateRubricMutationInput = rubricsApi.CreateRubricInput & {
  toastMessages?: {
    success: string;
    error: string;
  };
};

export function useCreateRubric() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (input: CreateRubricMutationInput) => {
      if (!profile?.tenant_id || !profile?.id)
        throw new Error("Not authenticated");

      const { toastMessages: _toastMessages, ...data } = input;

      // Authorization check
      await requirePermission(profile.id, "create", "rubrics");

      const result = await rubricsApi.createRubric(data, profile.tenant_id, profile.id);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "rubric.created",
        entityType: "rubric",
        entityId: result?.id,
        details: { name: data.name, maxPoints: data.max_points },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success(variables.toastMessages?.success ?? "Rubric created successfully");
    },
    onError: (error: Error, variables) => {
      // Duplicate failures used to show a false success and then two competing toasts.
      toast.error(
        variables.toastMessages?.error ?? "Failed to create rubric: " + error.message
      );
    },
  });
}

export function useUpdateRubric() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: string;
      name?: string;
      description?: string;
      max_points?: number;
      is_active?: boolean;
      is_template?: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "rubrics", id);

      const result = await rubricsApi.updateRubric(id, data);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "rubric.updated",
        entityType: "rubric",
        entityId: id,
        details: { updates: data },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      await queryClient.invalidateQueries({
        queryKey: ["rubric-details", variables.id],
      });
      toast.success("Rubric updated successfully");
    },
    onError: (error: Error) => {
      toast.error("Failed to update rubric: " + error.message);
    },
  });
}

export function useDeleteRubric() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id)
        throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "delete", "rubrics", id);

      const result = await rubricsApi.deleteRubric(id);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "rubric.deleted",
        entityType: "rubric",
        entityId: id,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["rubrics"] });
      toast.success("Rubric deleted successfully");
    },
    onError: (error: Error) => {
      toast.error("Failed to delete rubric: " + error.message);
    },
  });
}

// ==================== RUBRIC SCORING ====================

export function useSubmissionRubricScores(submissionId: string) {
  return useQuery({
    queryKey: ["submission-rubric-scores", submissionId],
    queryFn: async () => {
      if (!submissionId) return [];
      return rubricsApi.fetchSubmissionRubricScores(submissionId);
    },
    enabled: !!submissionId,
  });
}

export function useSaveRubricScore() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: {
      submission_id: string;
      criteria_id: string;
      level_id?: string;
      points_awarded: number;
      feedback?: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "grades");

      const result = await rubricsApi.saveRubricScore(data, profile.tenant_id);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "rubric_score.saved",
        entityType: "rubric_score",
        entityId: data.submission_id,
        details: { criteriaId: data.criteria_id, pointsAwarded: data.points_awarded },
      });

      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({
        queryKey: ["submission-rubric-scores", variables.submission_id],
      });
    },
    onError: (error: Error) => {
      toast.error("Failed to save score: " + error.message);
    },
  });
}

export function useCalculateRubricScore() {
  return useMutation({
    mutationFn: async (submissionId: string) => {
      return rubricsApi.calculateRubricScore(submissionId);
    },
  });
}
