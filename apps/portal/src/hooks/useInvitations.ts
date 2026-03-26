/**
 * useInvitations Hook
 * Manage user invitations
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as invitationsApi from "@/lib/api/invitations";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/useToast";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { Invitation, InvitationData } from "@/lib/api/invitations";

export function useInvitations(tenantId?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: invitations, isLoading, error } = useQuery({
    queryKey: ["invitations", tenantId],
    queryFn: async () => {
      if (!tenantId) return [];
      return invitationsApi.fetchInvitations(tenantId);
    },
    enabled: !!tenantId,
  });

  const createInvitationMutation = useMutation({
    mutationFn: async (data: invitationsApi.InvitationData) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "create", "invitations");
      
      const result = await invitationsApi.createInvitation(data);
      if (!result.success) throw new Error(result.error);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "invitation.created",
        entityType: "invitation",
        entityId: result.invitation?.id,
        details: { username: data.username, role: data.role },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations", tenantId] });
      toast({ title: "Invitation created", description: "User has been invited successfully." });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create invitation", description: error.message, variant: "destructive" });
    },
  });

  const resendInvitationMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "update", "invitations"); // Assuming resend requires update permission

      const result = await invitationsApi.resendInvitation(id);
      if (!result.success) throw new Error(result.error);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "invitation.resent",
        entityType: "invitation",
        entityId: id,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations", tenantId] });
      toast({ title: "Invitation resent", description: "Expiration has been extended." });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to resend invitation", description: error.message, variant: "destructive" });
    },
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      
      await requirePermission(profile.id, "delete", "invitations"); // Assuming cancel requires delete permission

      const result = await invitationsApi.cancelInvitation(id);
      if (!result.success) throw new Error(result.error);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "invitation.cancelled",
        entityType: "invitation",
        entityId: id,
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invitations", tenantId] });
      toast({ title: "Invitation cancelled" });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to cancel invitation", description: error.message, variant: "destructive" });
    },
  });

  return {
    invitations: invitations || [],
    isLoading,
    error,
    createInvitation: createInvitationMutation.mutate,
    resendInvitation: resendInvitationMutation.mutate,
    cancelInvitation: cancelInvitationMutation.mutate,
    isCreating: createInvitationMutation.isPending,
    isResending: resendInvitationMutation.isPending,
    isCancelling: cancelInvitationMutation.isPending,
  };
}
