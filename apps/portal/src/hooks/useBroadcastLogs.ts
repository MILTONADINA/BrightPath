/**
 * Broadcast Logs Hook - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { BroadcastLog } from "@/lib/api/communication";

export function useBroadcastLogs() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: logs, isLoading, error, refetch } = useQuery({
    queryKey: ["broadcast-logs", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) return []; return communicationApi.fetchBroadcastLogs(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
  });

  const createBroadcastMutation = useMutation({
    mutationFn: async (broadcastData: { broadcastType: string; templateId?: string; subject: string; content: string; channels: string[]; recipientCount: number }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "broadcast_logs");
      const result = await communicationApi.createBroadcastLog(broadcastData, profile.tenant_id, profile.id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "broadcast.created", entityType: "broadcast_log", entityId: result?.id, details: { type: broadcastData.broadcastType, recipientCount: broadcastData.recipientCount } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["broadcast-logs"] }); },
  });

  const updateBroadcastMutation = useMutation({
    mutationFn: async ({ id, sentCount, deliveredCount, failedCount }: { id: string; sentCount?: number; deliveredCount?: number; failedCount?: number }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "broadcast_logs", id);
      const result = await communicationApi.updateBroadcastLog(id, profile.tenant_id, { sentCount, deliveredCount, failedCount });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "broadcast.updated", entityType: "broadcast_log", entityId: id, details: { sentCount, deliveredCount, failedCount } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["broadcast-logs"] }); },
  });

  // INV-TRUTH-001: the zero-log fallback is safe only when consumers can
  // distinguish and retry a failed read.
  return { logs: logs || [], isLoading, error, refetch, createBroadcast: createBroadcastMutation.mutate, updateBroadcast: updateBroadcastMutation.mutate, isCreating: createBroadcastMutation.isPending, isUpdating: updateBroadcastMutation.isPending };
}
