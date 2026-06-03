import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type { AuditLog } from "@/lib/api/sessions";

export function useAuditLogs(filters?: { action?: string; entity_type?: string; user_id?: string; dateFrom?: string; dateTo?: string }) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: logs, isLoading, error } = useQuery({
    queryKey: ["audit-logs", filters],
    queryFn: async () => sessionsApi.fetchAuditLogs(filters),
  });

  const logAuditEvent = useMutation({
    mutationFn: async (event: Partial<sessionsApi.AuditLog>) => {
      if (!profile?.id || !profile?.tenant_id) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Attempted to log audit event without tenant context", { event });
        return;
      }
      await requirePermission(profile.id, "create", "audit_logs");
      const { getCorrelationId } = await import("@/lib/utils/correlationId");
      const correlationId = (event.metadata?.correlationId as string) || getCorrelationId();
      return sessionsApi.createAuditLog(event, profile.tenant_id, correlationId);
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["audit-logs"] }); },
    onError: (error: Error) => { toast({ title: "Error logging audit event", description: error.message, variant: "destructive" }); },
  });

  return { logs, isLoading, error, logAuditEvent: logAuditEvent.mutate };
}
