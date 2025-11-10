import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

export interface AuditLog {
  id: string;
  tenant_id: string;
  user_id?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  old_values?: unknown;
  new_values?: unknown;
  ip_address?: string;
  user_agent?: string;
  session_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export function useAuditLogs(filters?: {
  action?: string;
  entity_type?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: logs, isLoading } = useQuery({
    queryKey: ["audit-logs", filters],
    queryFn: async () => {
      let query = supabase
        .from("audit_logs")
        .select("id, tenant_id, user_id, action, entity_type, entity_id, old_values, new_values, metadata, ip_address, user_agent, created_at")
        .order("created_at", { ascending: false })
        .limit(100);

      if (filters?.action) {
        query = query.eq("action", filters.action);
      }
      if (filters?.entity_type) {
        query = query.eq("entity_type", filters.entity_type);
      }
      if (filters?.user_id) {
        query = query.eq("user_id", filters.user_id);
      }
      if (filters?.dateFrom) {
        query = query.gte("created_at", filters.dateFrom);
      }
      if (filters?.dateTo) {
        query = query.lte("created_at", filters.dateTo);
      }

      const { data, error } = await query;

      if (error) throw error;
      return (data || []) as unknown as AuditLog[];
    },
  });

  const logAuditEvent = useMutation({
    mutationFn: async (event: Partial<AuditLog>) => {
      if (!profile?.tenant_id) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Attempted to log audit event without tenant context", { event });
        return; // Do not log if tenant is missing
      }

      // Ensure correlation ID is included
      const { getCorrelationId } = await import("@/lib/utils/correlationId");
      const correlationId = event.metadata?.correlationId || getCorrelationId();

      const eventWithCorrelation = {
        ...event,
        tenant_id: profile.tenant_id,
        metadata: {
          ...event.metadata,
          correlationId,
        },
      };

      const { data, error } = await supabase
        .from("audit_logs")
        .insert([eventWithCorrelation])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["audit-logs"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error logging audit event",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return {
    logs,
    isLoading,
    logAuditEvent: logAuditEvent.mutate,
  };
}
