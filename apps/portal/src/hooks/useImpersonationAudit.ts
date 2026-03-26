/**
 * Impersonation Audit Hooks - with authorization
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { ImpersonationLog, ImpersonationStats } from "@/lib/api/sessions";

export function useImpersonationAudit(filters?: { startDate?: string; endDate?: string; impersonatorId?: string; impersonatedId?: string; isActive?: boolean; limit?: number }) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["impersonation-audit", profile?.tenant_id, filters],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); if (profile.role !== "super_admin" && profile.role !== "admin") throw new Error("Insufficient permissions"); return sessionsApi.fetchImpersonationLogs(profile.tenant_id, filters); },
    enabled: !!profile?.tenant_id && ["super_admin", "admin"].includes(profile?.role || ""),
  });
}

export function useImpersonationStats(period: "7d" | "30d" | "90d" = "30d") {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["impersonation-stats", profile?.tenant_id, period],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant context"); const periodDays = period === "7d" ? 7 : period === "30d" ? 30 : 90; return sessionsApi.fetchImpersonationStats(profile.tenant_id, periodDays); },
    enabled: !!profile?.tenant_id && ["super_admin", "admin"].includes(profile?.role || ""),
  });
}

export function useEndImpersonation() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (logId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "impersonation_sessions", logId);
      const result = await sessionsApi.endImpersonationSession(logId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "impersonation.ended", entityType: "impersonation_session", entityId: logId, details: { forced: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["impersonation-audit"] }); queryClient.invalidateQueries({ queryKey: ["impersonation-stats"] }); toast.success("Impersonation session ended"); },
    onError: (error: Error) => { toast.error(`Failed to end session: ${error.message}`); },
  });
}

export function useLogImpersonationAction() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ logId, action }: { logId: string; action: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "impersonation_actions");
      const result = await sessionsApi.logImpersonationAction(logId, action);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "impersonation.action_logged", entityType: "impersonation_action", entityId: logId, details: { actionType: action } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["impersonation-audit"] }); },
  });
}
