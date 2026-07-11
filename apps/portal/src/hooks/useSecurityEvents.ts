import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sessionsApi from "@/lib/api/sessions";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

export type { SecurityAuditEvent as SecurityEvent } from "@/lib/api/sessions";

export function useSecurityEvents(filters?: {
  // Real backend severity vocabulary (see SecurityEvent.severity in lib/api/security).
  // Only used as a query-key discriminator here; severity filtering is client-side.
  severity?: "low" | "medium" | "high" | "critical";
  resolved?: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  const { data: events, isLoading, error } = useQuery({
    queryKey: ["security-events", filters],
    // The list endpoint returns recent tenant-scoped events; severity/resolved
    // filtering is applied client-side in the consuming page.
    queryFn: async () => sessionsApi.fetchSecurityAuditEvents(),
  });

  const createEvent = useMutation({
    mutationFn: async (event: Partial<sessionsApi.SecurityAuditEvent>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "security_events");
      const result = await sessionsApi.createSecurityAuditEvent(event);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "security_event.created", entityType: "security_event", entityId: result?.id, details: { event_type: event.event_type } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["security-events"] }); },
  });

  const resolveEvent = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "security_events", id);
      const result = await sessionsApi.resolveSecurityAuditEvent(id);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "security_event.resolved", entityType: "security_event", entityId: id, details: { resolved: true } });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["security-events"] }); toast({ title: "Event Resolved", description: "Security event has been marked as resolved" }); },
    onError: (error: Error) => { toast({ title: "Error resolving event", description: error.message, variant: "destructive" }); },
  });

  return { events, isLoading, error, createEvent: createEvent.mutate, resolveEvent: resolveEvent.mutate };
}
