import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { ErrorLog } from "@/lib/api/sessions";

export const useErrorLogs = (tenantId?: string) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: errors, isLoading, error, isError, refetch } = useQuery({
    queryKey: ["error-logs", tenantId],
    queryFn: async () => sessionsApi.fetchErrorLogs(tenantId),
  });

  const logError = useMutation({
    mutationFn: async (errorLog: Omit<sessionsApi.ErrorLog, "id" | "created_at" | "resolved" | "resolved_at" | "resolved_by">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "error_logs");
      const result = await sessionsApi.createErrorLog(errorLog);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "error_log.created", entityType: "error_log", entityId: result?.id, details: { error_type: errorLog.error_type } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["error-logs"] }); },
  });

  const resolveError = useMutation({
    mutationFn: async (errorId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "error_logs", errorId);
      const result = await sessionsApi.resolveErrorLog(errorId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "error_log.resolved", entityType: "error_log", entityId: errorId, details: { resolved: true } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["error-logs"] }); toast({ title: "Success", description: "Error marked as resolved" }); },
    onError: (error: Error) => { toast({ title: "Error", description: `Failed to resolve error: ${error.message}`, variant: "destructive" }); },
  });

  return {
    errors,
    isLoading,
    error,
    isError,
    refetch,
    logError: logError.mutate,
    resolveError: resolveError.mutate,
  };
};
