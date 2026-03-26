import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import type { MessageApprovalWithDetails } from "@/types/communication";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { CommunicationSettings, CommunicationPermission, MessageApproval } from "@/lib/api/communication";

export function useCommunicationSettings() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["communication_settings", profile?.tenant_id], queryFn: async () => { if (!profile?.tenant_id) return null; return communicationApi.fetchCommunicationSettings(profile.tenant_id); }, enabled: !!profile?.tenant_id });
}

export function useUpdateCommunicationSettings() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (settings: Partial<communicationApi.CommunicationSettings>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "communication_settings");
      const result = await communicationApi.updateCommunicationSettings(profile.tenant_id, settings);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "communication_settings.updated", entityType: "communication_settings", details: { updates: Object.keys(settings) } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["communication_settings"] }); toast.success("Communication settings updated"); },
    onError: (error: Error) => { toast.error(`Failed to update settings: ${error.message}`); },
  });
}

export function useCommunicationPermissions() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["communication_permissions", profile?.tenant_id], queryFn: async () => { if (!profile?.tenant_id) return []; return communicationApi.fetchCommunicationPermissions(profile.tenant_id); }, enabled: !!profile?.tenant_id });
}

export function useUpdateCommunicationPermission() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ role, channel, permissions }: { role: string; channel: string; permissions: Partial<{ can_send: boolean; can_broadcast: boolean; requires_approval: boolean }> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "communication_permissions");
      const result = await communicationApi.updateCommunicationPermission(profile.tenant_id, role, channel, permissions);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "communication_permission.updated", entityType: "communication_permission", details: { role, channel, permissions } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["communication_permissions"] }); toast.success("Permission updated"); },
    onError: (error: Error) => { toast.error(`Failed to update permission: ${error.message}`); },
  });
}

export function useAllowedRecipients() {
  const { profile } = useAuth();
  return useQuery({ queryKey: ["allowed_recipients", profile?.id], queryFn: async () => { if (!profile?.id || !profile?.tenant_id) return []; return communicationApi.fetchAllowedRecipients(profile.id, profile.tenant_id); }, enabled: !!profile?.id && !!profile?.tenant_id });
}

export function useMessageApprovals() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["message_approvals", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await communicationApi.fetchMessageApprovals(profile.tenant_id);
      interface ApprovalItem { communication?: { body?: string | null; recipients?: Array<{ count: number }> }; [key: string]: unknown }
      return (data || []).map((item: ApprovalItem): MessageApprovalWithDetails => ({ ...(item as unknown as Omit<MessageApprovalWithDetails, 'message_preview' | 'recipient_count'>), message_preview: item.communication?.body || "", recipient_count: item.communication?.recipients?.[0]?.count || 0 }));
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useApproveMessage() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ approvalId, status, rejectionReason }: { approvalId: string; status: "approved" | "rejected"; rejectionReason?: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "message_approvals", approvalId);
      const result = await communicationApi.approveOrRejectMessage(approvalId, status, rejectionReason);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: `message_approval.${status}`, entityType: "message_approval", entityId: approvalId, details: { status, rejectionReason } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["message_approvals"] }); toast.success("Message approval processed"); },
    onError: (error: Error) => { toast.error(`Failed to process approval: ${error.message}`); },
  });
}
