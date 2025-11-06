import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";

export interface SecurityEvent {
  id: string;
  tenant_id?: string;
  user_id?: string;
  event_type: string;
  severity: "info" | "warning" | "critical";
  description: string;
  ip_address?: string;
  metadata?: Record<string, unknown>;
  resolved: boolean;
  resolved_by?: string;
  resolved_at?: string;
  created_at: string;
}

export function useSecurityEvents(filters?: {
  severity?: "info" | "warning" | "critical";
  resolved?: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: events, isLoading } = useQuery({
    queryKey: ["security-events", filters],
    queryFn: async () => {
      let query = (supabase as Record<string, unknown>)
        .from("security_events")
        .select("id, tenant_id, user_id, event_type, severity, description, ip_address, metadata, resolved, resolved_by, resolved_at, created_at")
        .order("created_at", { ascending: false })
        .limit(50);

      if (filters?.severity) {
        query = query.eq("severity", filters.severity);
      }
      if (filters?.resolved !== undefined) {
        query = query.eq("resolved", filters.resolved);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as unknown as SecurityEvent[];
    },
  });

  const createEvent = useMutation({
    mutationFn: async (event: Partial<SecurityEvent>) => {
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("security_events")
        .insert([event])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["security-events"] });
    },
  });

  const resolveEvent = useMutation({
    mutationFn: async (id: string) => {
      const { data: user } = await supabase.auth.getUser();

      const { data, error } = await (supabase as Record<string, unknown>)
        .from("security_events")
        .update({
          resolved: true,
          resolved_by: user.user?.id,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["security-events"] });
      toast({
        title: "Event Resolved",
        description: "Security event has been marked as resolved",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error resolving event",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    events,
    isLoading,
    createEvent: createEvent.mutate,
    resolveEvent: resolveEvent.mutate,
  };
}
