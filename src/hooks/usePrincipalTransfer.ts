import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import * as platformApi from "@/lib/api/platform";
import * as authApi from "@/lib/api/auth";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { TransferStatus, PrincipalTransferRequest } from "@/lib/api/tenant";

export function useCurrentTransferRequest() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["principal-transfer-current", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return tenantApi.fetchCurrentTransferRequest(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function usePendingTransferRequests() {
  return useQuery({
    queryKey: ["principal-transfer-pending"],
    queryFn: async () => {
      // Use platform API for platform admin to fetch all pending requests
      return platformApi.fetchTransferRequests();
    },
  });
}

export function useCreateTransferRequest() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { newEmail: string; reason?: string }) => {
      if (!user?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(user.id, "create", "principal_transfer_requests");

      const result = await tenantApi.createTransferRequest(
        profile.tenant_id, user.id, data.newEmail, data.reason
      );

      await logAuditEvent({
        userId: user.id, tenantId: profile.tenant_id,
        action: "principal_transfer.requested", entityType: "principal_transfer_request", entityId: result?.id,
        details: { newEmail: data.newEmail },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-current"] });
      toast({ title: "Request Submitted", description: "Principal transfer request has been sent to vendor for approval." });
    },
    onError: (error: unknown) => {
      const message = (error instanceof Error ? error.message : String(error)).includes("uniq_pending_principal_request")
        ? "You already have a pending principal transfer request" : (error instanceof Error ? error.message : String(error));
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });
}

export function useCancelTransferRequest() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (requestId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "principal_transfer_requests", requestId);

      const result = await tenantApi.cancelTransferRequest(requestId);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "principal_transfer.cancelled", entityType: "principal_transfer_request", entityId: requestId,
        details: { cancelled: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-current"] });
      toast({ title: "Request Cancelled", description: "Principal transfer request has been cancelled." });
    },
    onError: (error: unknown) => {
      toast({ title: "Error", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });
}

export function useDecideTransferRequest() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: { requestId: string; decision: "APPROVED" | "REJECTED"; retirePrevious?: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "principal_transfer_requests", data.requestId);

      const result = await tenantApi.decidePrincipalTransfer(data.requestId, data.decision, data.retirePrevious || false);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: `principal_transfer.${data.decision.toLowerCase()}`, entityType: "principal_transfer_request", entityId: data.requestId,
        details: { decision: data.decision },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-pending"] });
      toast({ title: variables.decision === "APPROVED" ? "Request Approved" : "Request Rejected",
        description: `Principal transfer request has been ${variables.decision.toLowerCase()}.` });
    },
    onError: (error: unknown) => {
      toast({ title: "Error", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });
}
