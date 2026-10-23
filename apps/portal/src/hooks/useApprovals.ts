/**
 * Approvals Hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useLeaveIntent } from "@/hooks/useLeaveIntent";
import { toast } from "sonner";
import {
  fetchPendingAssessmentsForApproval,
  fetchPendingLeaveRequests,
  approveAssessment,
  approveLeaveRequest,
  denyLeaveRequest,
  type PendingAssessment,
  type PendingLeaveRequest,
} from "@/lib/api/principal";

export type { PendingAssessment, PendingLeaveRequest };
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

/**
 * Hook to fetch pending assessments
 */
export function usePendingAssessments() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["pending-assessments", profile?.tenant_id],
    queryFn: () => fetchPendingAssessmentsForApproval(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to fetch pending leave requests
 */
export function usePendingLeaveRequests() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["pending-leave-requests", profile?.tenant_id],
    queryFn: () => fetchPendingLeaveRequests(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook to approve assessment
 */
export function useApproveAssessment() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (assessmentId: string) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "approve", "assessment", assessmentId);

      const result = await approveAssessment(assessmentId, profile.tenant_id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "assessment.approved",
        entityType: "assessment",
        entityId: assessmentId,
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Assessment published successfully");
      void queryClient.invalidateQueries({ queryKey: ["pending-assessments"] });
    },
    onError: (err: Error) => {
      toast.error(`Failed to publish: ${err.message}`);
    },
  });
}

/**
 * Hook to approve leave request
 */
export function useApproveLeaveRequest() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const intents = useLeaveIntent();

  return useMutation({
    mutationFn: async ({ requestId, version }: { requestId: string; version: number }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "approve", "leave_request", requestId);

      const key = `approve:${requestId}:${version}`;
      const result = await approveLeaveRequest(requestId, profile.tenant_id, profile.id, intents.take(key), version);
      intents.clear(key);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "leave_request.approved",
        entityType: "leave_request",
        entityId: requestId,
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Leave request approved");
      void queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] });
    },
    onError: (err: Error) => {
      toast.error(`Failed to approve: ${err.message}`);
    },
  });
}

/**
 * Hook to deny leave request
 */
export function useDenyLeaveRequest() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const intents = useLeaveIntent();

  return useMutation({
    mutationFn: async ({ requestId, version, reason }: { requestId: string; version: number; reason: string }) => {
      if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "deny", "leave_request", requestId);

      const key = `deny:${requestId}:${version}:${reason}`;
      const result = await denyLeaveRequest(requestId, profile.tenant_id, profile.id, reason, intents.take(key), version);
      intents.clear(key);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "leave_request.denied",
        entityType: "leave_request",
        entityId: requestId,
      });

      return result;
    },
    onSuccess: () => {
      toast.success("Leave request denied");
      void queryClient.invalidateQueries({ queryKey: ["pending-leave-requests"] });
    },
    onError: (err: Error) => {
      toast.error(`Failed to deny: ${err.message}`);
    },
  });
}
