import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface WebhookEndpoint {
  id: string;
  tenant_id: string;
  name: string;
  url: string;
  events: string[];
  is_active: boolean;
  retry_config: {
    max_retries: number;
    backoff_multiplier: number;
  };
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_endpoint_id: string;
  event_type: string;
  payload: any;
  status: "pending" | "success" | "failed" | "retrying";
  response_code?: number;
  response_body?: string;
  attempts: number;
  created_at: string;
  delivered_at?: string;
}

export function useWebhooks() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: webhooks, isLoading } = useQuery({
    queryKey: ["webhooks"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("webhook_endpoints" as any)
        .select("id, tenant_id, name, url, secret, events, is_active, retry_config, created_at, updated_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as WebhookEndpoint[];
    },
  });

  const createWebhook = useMutation({
    mutationFn: async (params: {
      name: string;
      url: string;
      events: string[];
      secret: string;
    }) => {
      const { data, error } = await supabase
        .from("webhook_endpoints" as any)
        .insert([params])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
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
    mutationFn: async ({ id, ...updates }: Partial<WebhookEndpoint> & { id: string }) => {
      const { data, error } = await supabase
        .from("webhook_endpoints" as any)
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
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
      const { error } = await supabase
        .from("webhook_endpoints" as any)
        .delete()
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["webhooks"] });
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
    createWebhook: createWebhook.mutate,
    updateWebhook: updateWebhook.mutate,
    deleteWebhook: deleteWebhook.mutate,
  };
}

export function useWebhookDeliveries(webhookId: string) {
  const { data: deliveries, isLoading } = useQuery({
    queryKey: ["webhook-deliveries", webhookId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("webhook_deliveries" as any)
        .select("id, webhook_endpoint_id, event_type, payload, status, response_code, response_body, attempts, next_retry_at, delivered_at, created_at")
        .eq("webhook_endpoint_id", webhookId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data || []) as unknown as WebhookDelivery[];
    },
  });

  return { deliveries, isLoading };
}
