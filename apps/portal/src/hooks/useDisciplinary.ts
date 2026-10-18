import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as disciplinaryApi from "@/lib/api/disciplinary";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from 'sonner';
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { BehaviorIncident, IncidentFilters, HearingFilters, SanctionFilters } from "@/lib/api/disciplinary";

export type DisciplinaryHearing = Awaited<ReturnType<typeof disciplinaryApi.fetchHearings>>[0];
export type DisciplinarySanction = Awaited<ReturnType<typeof disciplinaryApi.fetchSanctions>>[0];

export interface DisciplinaryStats {
  totalIncidents: number;
  activeSanctions: number;
  totalSanctions: number;
  pendingHearings: number;
}

// ========== INCIDENTS ==========
export function useIncidents(filters?: disciplinaryApi.IncidentFilters) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["behavior-incidents", filters, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      // fetchIncidentsWithFilters(filters?) derives tenant from the JWT — passing
      // tenant_id leading made `filters` the UUID, so real filters were dropped.
      return disciplinaryApi.fetchIncidentsWithFilters(filters);
    },
    enabled: !!profile?.tenant_id
  });
}

export function useCreateIncident() {
  const queryClient = useQueryClient();
  const { profile, user } = useAuth();

  return useMutation({
    mutationFn: async (incident: Record<string, unknown>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "behavior_incidents");

      const result = await disciplinaryApi.createIncidentWithTenant(incident, profile.tenant_id, user?.id);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "incident.created",
        entityType: "behavior_incident",
        entityId: result?.id,
        details: { incident_type: incident.incident_type },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["behavior-incidents"] });
      toast.success("Incident reported successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to report incident");
    },
  });
}

export function useUpdateIncident() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, ...data }: { id: string } & Record<string, unknown>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "behavior_incidents", id);

      const result = await disciplinaryApi.updateIncidentById(id, data);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "incident.updated",
        entityType: "behavior_incident",
        entityId: id,
        details: { updates: Object.keys(data) },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["behavior-incidents"] });
      toast.success("Incident updated successfully");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to update incident");
    },
  });
}

// ========== HEARINGS ==========
export function useHearings(filters?: disciplinaryApi.HearingFilters) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["disciplinary-hearings", filters, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      // fetchHearings(filters?) derives tenant from the JWT — passing tenant_id
      // leading made `filters` the UUID, so real filters were dropped.
      return disciplinaryApi.fetchHearings(filters);
    },
    enabled: !!profile?.tenant_id
  });
}

// ========== SANCTIONS ==========
export function useSanctions(filters?: disciplinaryApi.SanctionFilters) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["disciplinary-sanctions", filters, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      // fetchSanctions(filters?) derives tenant from the JWT — passing tenant_id
      // leading made `filters` the UUID, so real filters were dropped.
      return disciplinaryApi.fetchSanctions(filters);
    },
    enabled: !!profile?.tenant_id
  });
}

// ========== STATS ==========
export function useDisciplinaryStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ['disciplinary-stats', profile?.tenant_id],
    queryFn: async (): Promise<DisciplinaryStats> => {
      if (!profile?.tenant_id) return { totalIncidents: 0, activeSanctions: 0, totalSanctions: 0, pendingHearings: 0 };

      // INV-TRUTH-001: a rejected stats read must remain a rejected query. The
      // previous catch manufactured three zero measurements and made every
      // consumer's ErrorState branch unreachable.
      const response = await backendApi.get('/disciplinary/stats');
      return response.data;
    },
    enabled: !!profile?.tenant_id
  });
}
