/**
 * Broadcast Logs Hook
 * Tracks and manages communication broadcasts
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface BroadcastLog {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  broadcast_type: "single_tenant" | "multi_tenant" | "organization_wide";
  template_id: string | null;
  subject: string;
  content: string;
  channels: string[];
  recipient_count: number;
  sent_count: number;
  delivered_count: number;
  failed_count: number;
  initiated_by: string;
  approved_by: string | null;
  sent_at: string | null;
  created_at: string;
}

export function useBroadcastLogs() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: logs, isLoading, error } = useQuery({
    queryKey: ["broadcast-logs", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("broadcast_logs")
        .select(
          "id, tenant_id, organization_id, broadcast_type, template_id, subject, content, channels, recipient_count, sent_count, delivered_count, failed_count, initiated_by, approved_by, sent_at, created_at"
        )
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) throw error;
      return (data as unknown as BroadcastLog[]) || [];
    },
    enabled: !!profile?.tenant_id,
  });

  const createBroadcastMutation = useMutation({
    mutationFn: async (broadcastData: {
      broadcastType: string;
      templateId?: string;
      subject: string;
      content: string;
      channels: string[];
      recipientCount: number;
    }) => {
      if (!profile?.tenant_id || !profile?.id)
        throw new Error(
          "User and tenant must be defined to create a broadcast"
        );
      
      const insertPayload = {
        tenant_id: profile.tenant_id,
        organization_id: null,
        broadcast_type: broadcastData.broadcastType,
        template_id: broadcastData.templateId || null,
        subject: broadcastData.subject,
        content: broadcastData.content,
        channels: broadcastData.channels,
        recipient_count: broadcastData.recipientCount,
        initiated_by: profile.id,
      };

      const { data, error } = await supabase
        .from("broadcast_logs")
        .insert(insertPayload)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["broadcast-logs"] });
    },
  });

  const updateBroadcastMutation = useMutation({
    mutationFn: async ({
      id,
      sentCount,
      deliveredCount,
      failedCount,
    }: {
      id: string;
      sentCount?: number;
      deliveredCount?: number;
      failedCount?: number;
    }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      const updates: Record<string, number> = {};
      if (sentCount !== undefined) updates.sent_count = sentCount;
      if (deliveredCount !== undefined)
        updates.delivered_count = deliveredCount;
      if (failedCount !== undefined) updates.failed_count = failedCount;

      const { error } = await supabase
        .from("broadcast_logs")
        .update(updates)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["broadcast-logs"] });
    },
  });

  return {
    logs: logs || [],
    isLoading,
    error,
    createBroadcast: createBroadcastMutation.mutate,
    updateBroadcast: updateBroadcastMutation.mutate,
    isCreating: createBroadcastMutation.isPending,
    isUpdating: updateBroadcastMutation.isPending,
  };
}
