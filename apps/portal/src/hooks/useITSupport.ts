/**
 * IT Support Module Hooks
 *
 * Provides operations for IT tickets and device management.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as itApi from "@/lib/api/itSupport";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { ITTicket, ITDevice, ITStats, CreateITTicketInput } from "@/lib/api/itSupport";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function useITStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["it-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return itApi.fetchITStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useITTickets(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["it-tickets", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return itApi.fetchITTickets(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateITTicket() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: itApi.CreateITTicketInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "it_ticket");

      const result = await itApi.createITTicket(profile.tenant_id, input);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "it_ticket.created",
        entityType: "it_ticket",
        entityId: result?.id,
        details: { title: input.title, category: input.category, priority: input.priority },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["it-tickets"] });
      await queryClient.invalidateQueries({ queryKey: ["it-stats"] });
      toast.success("Ticket created successfully");
    },
    onError: (error: Error) => toast.error(`Failed to create ticket: ${error.message}`),
  });
}

export function useUpdateITTicketStatus() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ticketId, status }: { ticketId: string; status: itApi.ITTicket['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "it_ticket", ticketId);

      const result = await itApi.updateITTicketStatus(ticketId, status);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: `it_ticket.${status}`,
        entityType: "it_ticket",
        entityId: ticketId,
        details: { status },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["it-tickets"] });
      await queryClient.invalidateQueries({ queryKey: ["it-stats"] });
      toast.success("Ticket status updated");
    },
    onError: (error: Error) => toast.error(`Failed to update: ${error.message}`),
  });
}

export function useITDevices() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["it-devices", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return itApi.fetchITDevices(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}
