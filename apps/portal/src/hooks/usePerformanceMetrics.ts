import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { PerformanceMetric } from "@/lib/api/analytics";

export const usePerformanceMetrics = (tenantId?: string) => {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: metrics, isLoading } = useQuery({
    queryKey: ["performance-metrics", tenantId],
    queryFn: async () => analyticsApi.fetchPerformanceMetrics(tenantId),
  });

  const recordMetric = useMutation({
    mutationFn: async (metric: Omit<analyticsApi.PerformanceMetric, "id" | "created_at">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "performance_metrics");
      const result = await analyticsApi.recordPerformanceMetric(metric);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "performance_metric.recorded", entityType: "performance_metric", details: { metric_name: metric.metric_name } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["performance-metrics"] }); },
  });

  return { metrics, isLoading, recordMetric: recordMetric.mutate };
};
