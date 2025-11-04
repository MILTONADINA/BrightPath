import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";

export interface PerformanceMetric {
  id: string;
  tenant_id?: string;
  page_route: string;
  metric_name: string;
  value: number;
  user_agent?: string;
  device_type?: string;
  created_at: string;
}

export const usePerformanceMetrics = (tenantId?: string) => {
  const queryClient = useQueryClient();

  const { data: metrics, isLoading } = useQuery({
    queryKey: ["performance-metrics", tenantId],
    queryFn: async () => {
      const query = supabase
        .from("performance_metrics")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000);

      if (tenantId) {
        query.eq("tenant_id", tenantId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PerformanceMetric[];
    },
  });

  const recordMetric = useMutation({
    mutationFn: async (metric: Omit<PerformanceMetric, "id" | "created_at">) => {
      const { data, error } = await supabase
        .from("performance_metrics")
        .insert(metric)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["performance-metrics"] });
    },
  });

  return {
    metrics,
    isLoading,
    recordMetric: recordMetric.mutate,
  };
};
