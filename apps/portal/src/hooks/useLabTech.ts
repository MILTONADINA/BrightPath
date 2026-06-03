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
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabStats(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useLabEquipment(searchTerm?: string, limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-equipment", profile?.tenant_id, searchTerm, limit],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabEquipment(profile.tenant_id, searchTerm, limit); },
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
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["lab-equipment"] }); queryClient.invalidateQueries({ queryKey: ["lab-stats"] }); toast.success("Status updated"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useLabMaintenance(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-maintenance", profile?.tenant_id, limit],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabMaintenance(profile.tenant_id, limit); },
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
      const result = await labApi.createLabMaintenance(profile.tenant_id, input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "maintenance.scheduled", entityType: "lab_maintenance", entityId: result?.id });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["lab-maintenance"] }); queryClient.invalidateQueries({ queryKey: ["lab-stats"] }); toast.success("Maintenance scheduled"); },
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
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["lab-maintenance"] }); queryClient.invalidateQueries({ queryKey: ["lab-stats"] }); toast.success("Maintenance completed"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useLabChemicals() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["lab-chemicals", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return labApi.fetchLabChemicals(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}
