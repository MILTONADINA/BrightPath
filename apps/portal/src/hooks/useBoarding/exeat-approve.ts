/**
 * Boarding - leave approval against the reviewed custody snapshot
 * (BP-BOARDING-LEAVE-APPROVE-001). The caller supplies the snapshot digest it
 * showed the approver and one intent id per user attempt.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { exeatRefusalCode } from "@/lib/api/boarding/exeats";

export interface ApproveExeatInput {
  id: string;
  /** Digest from the custody snapshot the approver reviewed. */
  custodySnapshotRef: string;
  /** One per user attempt; the caller keeps it across retries (FR-012). */
  intentId: string;
}

export function useApproveExeat() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, custodySnapshotRef, intentId }: ApproveExeatInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "exeat_requests", id);

      const { data } = await backendApi.post(`/boarding/leave-requests/${id}/decision`, {
        decision: "APPROVE",
        intent_id: intentId,
        custody_snapshot_ref: custodySnapshotRef,
      });

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "exeat.approved",
        entityType: "exeat_request",
        entityId: id,
        details: { approved: true },
      });

      return data?.data ?? data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["exeat-requests"] });
      toast({ title: "Exeat approved" });
    },
    onError: (error) => {
      // CUSTODY_CHANGED is shown inside the approval dialog, which reloads the snapshot.
      if (exeatRefusalCode(error) === "CUSTODY_CHANGED") return;
      toast({ title: "Failed to approve exeat", variant: "destructive" });
    },
  });
}
