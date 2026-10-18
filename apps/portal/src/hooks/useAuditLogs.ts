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
    mutationFn: async (event: sessionsApi.CreateAuditLogInput) => {
      if (!profile?.id || !profile?.tenant_id) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Attempted to log audit event without tenant context", { event });
        return;
      }
      await requirePermission(profile.id, "create", "audit_logs");
      if (!event.action) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.warn("Attempted to log audit event without an action", { event });
        return;
      }
      const { getCorrelationId } = await import("@/lib/utils/correlationId");
      const correlationId = (event.metadata?.correlationId as string) || getCorrelationId();
      // createAuditLog takes a single body arg and POSTs to the real
      // /audit-logs route. tenant_id/user_id are derived server-side from the
      // JWT, so they are not sent; correlationId rides along in metadata.
      return sessionsApi.createAuditLog({
        action: event.action,
        entity_type: event.entity_type,
        entity_id: event.entity_id,
        metadata: { ...(event.metadata ?? {}), correlationId },
      });
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["audit-logs"] }); },
    onError: (error: Error) => { toast({ title: "Error logging audit event", description: error.message, variant: "destructive" }); },
  });

  return { logs, isLoading, error, logAuditEvent: logAuditEvent.mutate };
}
