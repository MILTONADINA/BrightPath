import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";

export interface SystemHealthMetric {
  id: string;
  tenant_id: string;
  metric_type: string;
  value: number;
  unit: string;
  metadata: Record<string, unknown>;
  recorded_at: string;
  created_at: string;
}

export const useSystemHealth = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: metrics, isLoading } = useQuery({
    queryKey: ["system-health", tenantId],
    queryFn: async () => {
      const query = supabase
        .from("system_health_metrics")
        .select("id, tenant_id, metric_type, value, unit, metadata, recorded_at, created_at")
        .order("recorded_at", { ascending: false })
        .limit(100);

      if (tenantId) {
        query.eq("tenant_id", tenantId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as SystemHealthMetric[];
    },
  });

  const recordMetric = useMutation({
    mutationFn: async (metric: Omit<SystemHealthMetric, "id" | "created_at">) => {
      const { data, error } = await supabase
        .from("system_health_metrics")
        .insert([{ ...metric, tenant_id: metric.tenant_id || profile?.tenant_id || "", metadata: metric.metadata as any }] as any)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["system-health"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to record metric: ${error.message}`,
        variant: "destructive",
      });
    },
  });

  return {
    metrics,
    isLoading,
    recordMetric: recordMetric.mutate,
  };
};
