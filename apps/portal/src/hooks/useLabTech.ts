/**
 * Lab Technician Hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as labApi from "@/lib/api/labTech";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type { LabEquipment, LabMaintenance, LabChemical, LabStats, CreateMaintenanceInput } from "@/lib/api/labTech";

export function useLabStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-stats", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabStats(); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLabEquipment(searchTerm?: string, limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-equipment", profile?.tenant_id, searchTerm, limit],
    // fetchLabEquipment(searchTerm?, limit?) derives tenant from the JWT — passing
    // tenant_id leading pushed searchTerm/limit out of slot (search = tenant UUID).
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabEquipment(searchTerm, limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateEquipmentStatus() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ equipmentId, status }: { equipmentId: string; status: labApi.LabEquipment['status'] }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "lab_equipment", equipmentId);
      const result = await labApi.updateEquipmentStatus(equipmentId, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "equipment.status_updated", entityType: "lab_equipment", entityId: equipmentId, details: { status } });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["lab-equipment"] }); await queryClient.invalidateQueries({ queryKey: ["lab-stats"] }); toast.success("Status updated"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useLabMaintenance(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-maintenance", profile?.tenant_id, limit],
    // fetchLabMaintenance(limit?) derives tenant from the JWT — passing tenant_id
    // leading put the UUID into `limit`, so the real limit was dropped.
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabMaintenance(limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000,
  });
}

export function useScheduleLabMaintenance() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: labApi.CreateMaintenanceInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "lab_maintenance");
      // createLabMaintenance(input) derives tenant from the JWT — passing tenant_id
      // leading sent the UUID as the body and dropped the real maintenance input.
      const result = await labApi.createLabMaintenance(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "maintenance.scheduled", entityType: "lab_maintenance", entityId: result?.id });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["lab-maintenance"] }); await queryClient.invalidateQueries({ queryKey: ["lab-stats"] }); toast.success("Maintenance scheduled"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useCompleteLabMaintenance() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (maintenanceId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "lab_maintenance", maintenanceId);
      const result = await labApi.completeLabMaintenance(maintenanceId);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "maintenance.completed", entityType: "lab_maintenance", entityId: maintenanceId });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["lab-maintenance"] }); await queryClient.invalidateQueries({ queryKey: ["lab-stats"] }); toast.success("Maintenance completed"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useLabChemicals() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-chemicals", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabChemicals(); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}
