/**
 * Grade Release Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchCurrentTermForRelease,
  fetchTermAssessments,
  fetchGradeStats,
  fetchTotalActiveStudents,
  publishAssessments,
  type TermForRelease,
  type AssessmentForRelease,
  type GradeStatData,
} from "@/lib/api/principal";

export type { TermForRelease, AssessmentForRelease, GradeStatData };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch current term for grade release
 */
export function useCurrentTermForRelease() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["current-term", profile?.tenant_id],
    queryFn: () => fetchCurrentTermForRelease(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to fetch term assessments for release
 */
export function useTermAssessments(termId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["term-assessments-release", termId, profile?.tenant_id],
    queryFn: () => fetchTermAssessments(profile!.tenant_id!, termId!),
    enabled: !!profile?.tenant_id && !!termId,
    staleTime: 2 * 60 * 1000,
  });
}

/**
 * Hook to fetch grade statistics
 */
export function useGradeStats(termId?: string) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["grade-stats", termId, profile?.tenant_id],
    queryFn: () => fetchGradeStats(profile!.tenant_id!, termId!),
    enabled: !!profile?.tenant_id && !!termId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch total active students
 */
export function useTotalActiveStudents() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["total-students", profile?.tenant_id],
    queryFn: () => fetchTotalActiveStudents(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

/**
 * Hook to publish assessments
 */
export function usePublishAssessments() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assessmentIds: string[]) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "assessment");

      const result = await publishAssessments(profile.tenant_id, assessmentIds);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessments.released",
        entityType: "assessment",
        entityId: "bulk-release",
        details: { count: assessmentIds.length, assessmentIds },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["term-assessments-release"] });
      toast.success("Grades released successfully");
    },
    onError: (err: Error) => {
      toast.error(`Failed to release grades: ${err.message}`);
    },
  });
}
