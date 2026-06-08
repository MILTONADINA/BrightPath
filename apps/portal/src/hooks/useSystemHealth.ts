import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as analyticsApi from "@/lib/api/analytics";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { SystemHealthMetric } from "@/lib/api/analytics";

export const useSystemHealth = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: metrics, isLoading, error } = useQuery({
    queryKey: ["system-health", tenantId],
    queryFn: async () => analyticsApi.fetchSystemHealthMetrics(tenantId),
  });

  const recordMetric = useMutation({
    mutationFn: async (metric: Omit<analyticsApi.SystemHealthMetric, "id" | "created_at">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "system_health_metrics");
      const result = await analyticsApi.recordSystemHealthMetric(metric, profile.tenant_id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "system_health_metric.recorded", entityType: "system_health_metric", details: { metric_type: metric.metric_type } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["system-health"] }); },
    onError: (error: Error) => { toast({ title: "Error", description: `Failed to record metric: ${error.message}`, variant: "destructive" }); },
  });

  return { metrics, isLoading, error, recordMetric: recordMetric.mutate };
};
