/**
 * Security Module Hooks
 *
 * Provides operations for visitor logs, gate passes, and incidents.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as securityApi from "@/lib/api/security";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { VisitorLog, GatePass, SecurityIncident, SecurityStats, CheckInVisitorInput } from "@/lib/api/security";
export { VISITOR_WRITE_AVAILABLE } from "@/lib/api/security";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function useSecurityStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["security-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return securityApi.fetchSecurityStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useVisitorLogs(searchTerm?: string, limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["visitor-logs", profile?.tenant_id, searchTerm, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return securityApi.fetchVisitorLogs(profile.tenant_id, searchTerm, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCurrentVisitors() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["current-visitors", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return securityApi.fetchCurrentVisitors(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCheckInVisitor() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: securityApi.CheckInVisitorInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "visitor_log");

      const result = await securityApi.checkInVisitor(profile.tenant_id, input);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "visitor.checked_in",
        entityType: "visitor_log",
        entityId: result?.id,
        details: { visitor_name: input.visitor_name },
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["visitor-logs"] });
      await queryClient.invalidateQueries({ queryKey: ["current-visitors"] });
      await queryClient.invalidateQueries({ queryKey: ["security-stats"] });
      toast.success("Visitor checked in successfully");
    },
    onError: (error: Error) => toast.error(`Failed to check in: ${error.message}`),
  });
}

export function useCheckOutVisitor() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (visitorLogId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "visitor_log", visitorLogId);

      const result = await securityApi.checkOutVisitor(visitorLogId);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "visitor.checked_out",
        entityType: "visitor_log",
        entityId: visitorLogId,
      });
      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["visitor-logs"] });
      await queryClient.invalidateQueries({ queryKey: ["current-visitors"] });
      await queryClient.invalidateQueries({ queryKey: ["security-stats"] });
      toast.success("Visitor checked out");
    },
    onError: (error: Error) => toast.error(`Failed to check out: ${error.message}`),
  });
}

export function useGatePasses(status?: securityApi.GatePass['status']) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["gate-passes", profile?.tenant_id, status],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return securityApi.fetchGatePasses(profile.tenant_id, status);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useProcessGatePass() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ passId, status }: { passId: string; status: 'approved' | 'rejected' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "approve", "gate_pass", passId);

      const result = await securityApi.processGatePass(passId, status, profile.id);
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: `gate_pass.${status}`,
        entityType: "gate_pass",
        entityId: passId,
      });
      return result;
    },
    onSuccess: async (_, variables) => {
      await queryClient.invalidateQueries({ queryKey: ["gate-passes"] });
      await queryClient.invalidateQueries({ queryKey: ["security-stats"] });
      toast.success(`Gate pass ${variables.status}`);
    },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useSecurityIncidents(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["security-incidents", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return securityApi.fetchSecurityIncidents(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Hook for fetching recent security audit log entries
 * Used by AdminDashboard for activity feed
 */
export function useRecentSecurityAuditLogs(limit: number = 5) {
  return useQuery({
    queryKey: ["security-audit-logs", limit],
    queryFn: async () => {
      const { fetchSecurityAuditEvents } = await import("@/lib/api/sessions");
      return fetchSecurityAuditEvents(limit);
    },
    staleTime: 60 * 1000, // 1 minute
  });
}
