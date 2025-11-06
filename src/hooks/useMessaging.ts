/**
 * Enhanced Messaging Hook
 * Multi-channel messaging with opt-ins and delivery tracking
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface MessageChannel {
  id: string;
  tenant_id: string;
  channel_type: 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';
  provider: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MessageOptIn {
  id: string;
  user_id: string;
  channel_type: 'sms' | 'whatsapp' | 'push';
  opted_in: boolean;
  consented_at: string | null;
  revoked_at: string | null;
}

export interface MessageDelivery {
  id: string;
  message_id: string;
  recipient_id: string;
  channel_type: string;
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'bounced';
  sent_at: string | null;
  delivered_at: string | null;
  error_message: string | null;
}

export function useMessaging() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: channels } = useQuery({
    queryKey: ["message-channels", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_channels")
        .select("id, tenant_id, channel_type, provider, is_active, created_at")
        .eq("tenant_id", profile?.tenant_id ?? "");

      if (error) throw error;
      return data as unknown as MessageChannel[];
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: optIns } = useQuery({
    queryKey: ["message-opt-ins", profile?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("message_opt_ins")
        .select("id, user_id, channel_type, opted_in, consented_at, revoked_at")
        .eq("user_id", profile?.id ?? "");

      if (error) throw error;
      return data as unknown as MessageOptIn[];
    },
    enabled: !!profile?.id,
  });

  const updateOptInMutation = useMutation({
    mutationFn: async ({ channelType, optedIn }: { channelType: 'sms' | 'whatsapp' | 'push'; optedIn: boolean }) => {
      const { error } = await supabase
        .from("message_opt_ins")
        .upsert({
          user_id: profile?.id ?? "",
          tenant_id: profile?.tenant_id ?? "",
          channel_type: channelType,
          opted_in: optedIn,
          consented_at: optedIn ? new Date().toISOString() : null,
          revoked_at: !optedIn ? new Date().toISOString() : null,
        });

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["message-opt-ins"] });
      toast({
        title: "Preferences updated",
        description: "Your messaging preferences have been saved.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to update preferences",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const getDeliveryStatus = async (messageId: string) => {
    const { data, error } = await supabase
      .from("message_deliveries")
      .select("*")
      .eq("message_id", messageId);

    if (error) throw error;
    return data as unknown as MessageDelivery[];
  };

  return {
    channels: channels || [],
    optIns: optIns || [],
    updateOptIn: updateOptInMutation.mutate,
    getDeliveryStatus,
    isUpdating: updateOptInMutation.isPending,
  };
}
