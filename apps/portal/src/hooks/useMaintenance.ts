/**
 * Maintenance Module Hooks
 *
 * Provides CRUD operations for maintenance requests and facilities.
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as maintenanceApi from "@/lib/api/maintenance";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// Re-export types from API
export type {
  MaintenanceRequest,
  Facility,
  MaintenanceStats,
  CreateMaintenanceRequestInput
} from "@/lib/api/maintenance";
export { MAINTENANCE_WRITE_AVAILABLE } from "@/lib/api/maintenance";

// ============================================
// Maintenance Stats Hooks
// ============================================

export function useMaintenanceStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["maintenance-stats", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return maintenanceApi.fetchMaintenanceStats(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

// ============================================
// Maintenance Request Hooks
// ============================================

export function useMaintenanceRequests(limit?: number) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["maintenance-requests", profile?.tenant_id, limit],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return maintenanceApi.fetchMaintenanceRequests(profile.tenant_id, limit);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000,
  });
}

export function useMaintenanceRequest(requestId?: string) {
  return useQuery({
    queryKey: ["maintenance-request", requestId],
    queryFn: async () => {
      if (!requestId) throw new Error("Request ID required");
      return maintenanceApi.fetchMaintenanceRequest(requestId);
    },
    enabled: !!requestId,
  });
}

export function useCreateMaintenanceRequest() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: maintenanceApi.CreateMaintenanceRequestInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "maintenance_request");

      const result = await maintenanceApi.createMaintenanceRequest(profile.tenant_id, input);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "maintenance_request.created",
        entityType: "maintenance_request",
        entityId: result?.id,
        details: { title: input.title, category: input.category, priority: input.priority },
      });

      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["maintenance-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] }),
      ]);
      toast.success("Work order created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create work order: ${error.message}`);
    },
  });
}

export function useUpdateMaintenanceRequestStatus() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ requestId, status }: { requestId: string; status: maintenanceApi.MaintenanceRequest['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "maintenance_request", requestId);

      const result = await maintenanceApi.updateMaintenanceRequestStatus(requestId, status);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "maintenance_request.status_updated",
        entityType: "maintenance_request",
        entityId: requestId,
        details: { status },
      });

      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["maintenance-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["maintenance-stats"] }),
      ]);
      toast.success("Work order status updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update status: ${error.message}`);
    },
  });
}

export function useUpdateMaintenanceRequest() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ requestId, updates }: { requestId: string; updates: Partial<maintenanceApi.MaintenanceRequest> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "maintenance_request", requestId);

      const result = await maintenanceApi.updateMaintenanceRequest(requestId, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "maintenance_request.updated",
        entityType: "maintenance_request",
        entityId: requestId,
        details: { updates },
      });

      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["maintenance-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["maintenance-request"] }),
      ]);
      toast.success("Work order updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update work order: ${error.message}`);
    },
  });
}

// ============================================
// Facility Hooks
// ============================================

export function useFacilities() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["facilities", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return maintenanceApi.fetchFacilities(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

export function useFacility(facilityId?: string) {
  return useQuery({
    queryKey: ["facility", facilityId],
    queryFn: async () => {
      if (!facilityId) throw new Error("Facility ID required");
      return maintenanceApi.fetchFacility(facilityId);
    },
    enabled: !!facilityId,
  });
}

export function useCreateFacility() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: Omit<maintenanceApi.Facility, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "facility");

      const result = await maintenanceApi.createFacility(profile.tenant_id, input);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "facility.created",
        entityType: "facility",
        entityId: result?.id,
        details: { name: input.name },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["facilities"] });
      toast.success("Facility created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create facility: ${error.message}`);
    },
  });
}

export function useUpdateFacility() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ facilityId, updates }: { facilityId: string; updates: Partial<maintenanceApi.Facility> }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "facility", facilityId);

      const result = await maintenanceApi.updateFacility(facilityId, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "facility.updated",
        entityType: "facility",
        entityId: facilityId,
        details: { updates },
      });

      return result;
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["facilities"] }),
        queryClient.invalidateQueries({ queryKey: ["facility"] }),
      ]);
      toast.success("Facility updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update facility: ${error.message}`);
    },
  });
}
