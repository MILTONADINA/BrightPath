import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as tenantApi from "@/lib/api/tenant";
import * as platformApi from "@/lib/api/platform";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { TransferRequest as PrincipalTransferRequest } from "@/lib/api/tenant";
export type TransferStatus = tenantApi.TransferRequest["status"];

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

/**
 * Principal-transfer creation from tenant Settings is NOT wired: the only
 * deployed create handler (POST /owner/principal-transfer-requests) is
 * OWNER-scoped and keyed on schoolId + requestedPrincipalId (UUIDs), which this
 * email-based tenant form cannot supply. The form's Submit control is guarded
 * (disabled) so it can never fire a 404/400; owners use the dedicated
 * RequestPrincipalTransfer dialog instead. `transferCreationAvailable` exposes
 * that state to the UI.
 */
export const transferCreationAvailable = false;

export function useCreateTransferRequest() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (_data: { newEmail: string; reason?: string }) => {
      throw new Error(
        "Principal transfer requests are submitted from the school owner console.",
      );
    },
    onError: (error: unknown) => {
      toast({
        title: "Not available here",
        description: error instanceof Error ? error.message : String(error),
        variant: "destructive",
      });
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
      void queryClient.invalidateQueries({ queryKey: ["principal-transfer-current"] });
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
    mutationFn: async (data: { requestId: string; tenantId: string; decision: "APPROVED" | "REJECTED"; notes?: string }) => {
      // The reviewer's own profile carries no single tenant_id (a platform
      // admin is tenantless), so the tenant is the one that owns the request
      // row being reviewed; the backend resolves the request on { id, tenant_id }.
      if (!profile?.id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "principal_transfer_requests", data.requestId);

      // Route through the platform review endpoint (POST /platform/transfer-
      // requests/:id/review); the tenant `decide` endpoint is ADMIN/PRINCIPAL/
      // OWNER-gated, so a platform_admin caller got 403.
      const result = await platformApi.reviewTransferRequest(data.requestId, {
        tenant_id: data.tenantId,
        action: data.decision === "APPROVED" ? "approve" : "reject",
        reason: data.notes,
      });

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id ?? "",
        action: `principal_transfer.${data.decision.toLowerCase()}`, entityType: "principal_transfer_request", entityId: data.requestId,
        details: { decision: data.decision },
      });

      return result;
    },
    onSuccess: (_, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["principal-transfer-pending"] });
      toast({ title: variables.decision === "APPROVED" ? "Request Approved" : "Request Rejected",
        description: `Principal transfer request has been ${variables.decision.toLowerCase()}.` });
    },
    onError: (error: unknown) => {
      toast({ title: "Error", description: (error instanceof Error ? error.message : String(error)), variant: "destructive" });
    },
  });
}
