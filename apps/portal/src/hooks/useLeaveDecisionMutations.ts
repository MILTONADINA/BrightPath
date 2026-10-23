import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useLeaveIntent } from "@/hooks/useLeaveIntent";
import { principalPortalService } from "@/lib/api/principal-portal";

const KEY = ["pending-leave-requests"];

/** 409 means the request changed after the list loaded; the queue reloads. */
export function describeDecisionFailure(verb: string, err: Error): string {
  if (axios.isAxiosError(err) && err.response?.status === 409) {
    return "This request changed since you opened it. The list has been refreshed; review it again.";
  }
  // The backend answers { success: false, error: { message } }; the axios
  // message alone would only say "Request failed with status code 4xx".
  const detail = axios.isAxiosError(err) ? err.response?.data?.error?.message : undefined;
  return `Failed to ${verb}: ${typeof detail === "string" && detail ? detail : err.message}`;
}

/**
 * The three leave decisions the live Approvals page can send to
 * POST /staff/leave/requests/:id/decisions. Each carries the reviewed version
 * and a per-(request, version) intent, and reloads the queue on any failure.
 */
export function useLeaveDecisionMutations() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const intents = useLeaveIntent();

  const identity = () => {
    if (!profile?.tenant_id || !profile?.id) throw new Error("Not authenticated");
    return { tenantId: profile.tenant_id, approverId: profile.id };
  };
  const settle = (done: string, verb: string) => ({
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      toast.success(done);
    },
    onError: (err: Error) => {
      void queryClient.invalidateQueries({ queryKey: KEY });
      toast.error(describeDecisionFailure(verb, err));
    },
  });

  const approve = useMutation({
    mutationFn: async ({ requestId, version }: { requestId: string; version: number }) => {
      const { tenantId, approverId } = identity();
      const key = `approve:${requestId}:${version}`;
      await principalPortalService.approveLeaveRequest(tenantId, requestId, approverId, intents.take(key), version);
      intents.clear(key);
    },
    ...settle("Leave request approved", "approve"),
  });

  const deny = useMutation({
    mutationFn: async ({ requestId, version, reason }: { requestId: string; version: number; reason: string }) => {
      const { tenantId, approverId } = identity();
      const key = `deny:${requestId}:${version}:${reason}`;
      await principalPortalService.denyLeaveRequest(tenantId, requestId, approverId, reason, intents.take(key), version);
      intents.clear(key);
    },
    ...settle("Leave request denied", "deny"),
  });

  const partial = useMutation({
    mutationFn: async ({ requestId, version, approvedDays, reason }: { requestId: string; version: number; approvedDays: string; reason: string }) => {
      const { tenantId, approverId } = identity();
      const key = `partial:${requestId}:${version}:${approvedDays}:${reason}`;
      await principalPortalService.partiallyApproveLeaveRequest(tenantId, requestId, approverId, approvedDays, reason, intents.take(key), version);
      intents.clear(key);
    },
    ...settle("Leave request partially approved", "partially approve"),
  });

  return { approve, deny, partial };
}
