import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { WebhookEndpoint, WebhookDelivery } from "@/lib/api/communication";

export function useWebhooks() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: webhooks, isLoading, error, isError, refetch } = useQuery({
    queryKey: ["webhooks"],
    queryFn: async () => {
      return communicationApi.fetchWebhookEndpoints();
    },
    retry: false,
  });

  const createWebhook = useMutation({
    mutationFn: async (params: {
      name: string;
      url: string;
      events: string[];
      secret: string;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "create", "webhooks");

      // The tenant is derived server-side from the session; it is not a client field.
      const result = await communicationApi.createWebhookEndpoint(params);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "webhook.created",
        entityType: "webhook",
        entityId: result?.id,
        details: { name: params.name, url: params.url, events: params.events },
      });

      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["webhooks"] });
      toast({
        title: "Webhook Created",
        description: "Webhook endpoint has been configured",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error creating webhook",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const updateWebhook = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<communicationApi.WebhookEndpoint> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "webhooks", id);

      const result = await communicationApi.updateWebhookEndpoint(id, updates);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "webhook.updated",
        entityType: "webhook",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["webhooks"] });
      toast({
        title: "Webhook Updated",
        description: "Webhook configuration has been updated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error updating webhook",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const deleteWebhook = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "delete", "webhooks", id);

      const result = await communicationApi.deleteWebhookEndpoint(id);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "webhook.deleted",
        entityType: "webhook",
        entityId: id,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["webhooks"] });
      toast({
        title: "Webhook Deleted",
        description: "Webhook endpoint has been removed",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error deleting webhook",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    webhooks,
    isLoading,
    error,
    isError,
    // INV-TRUTH-001: expose retry with the list error so consumers cannot
    // present a rejected webhook read as zero configured endpoints.
    refetch,
    createWebhook: createWebhook.mutate,
    updateWebhook: updateWebhook.mutate,
    deleteWebhook: deleteWebhook.mutate,
  };
}

export function useWebhookDeliveries(webhookId: string) {
  const { data: deliveries, isLoading, error, isError, refetch } = useQuery({
    queryKey: ["webhook-deliveries", webhookId],
    queryFn: async () => {
      return communicationApi.fetchWebhookDeliveries(webhookId);
    },
    retry: false,
  });

  return { deliveries, isLoading, error, isError, refetch };
}
