/**
 * Warden Dashboard Hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as wardenApi from "@/lib/api/warden";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type { BoardingHouse, BoardingAllocation, AttendanceRecord, WardenStats, CreateAllocationInput } from "@/lib/api/warden";

export function useWardenStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["warden-stats", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return wardenApi.fetchWardenStats(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useBoardingHouses() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["warden-hostels", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return wardenApi.fetchBoardingHouses(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function usePendingAllocations() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["pending-allocations", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return wardenApi.fetchPendingAllocations(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 1 * 60 * 1000, // 1 minute
  });
}

export function useHostelAttendance(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["hostel-attendance", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return wardenApi.fetchHostelAttendance(profile.tenant_id, limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useApproveAllocation() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ allocationId, approved }: { allocationId: string; approved: boolean }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "boarding_allocation", allocationId);
      const result = await wardenApi.approveAllocation(allocationId, approved);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: approved ? "allocation.approved" : "allocation.rejected", entityType: "boarding_allocation", entityId: allocationId });
      return result;
    },
    onSuccess: async (_, vars) => { await queryClient.invalidateQueries({ queryKey: ["pending-allocations"] }); await queryClient.invalidateQueries({ queryKey: ["warden-stats"] }); await queryClient.invalidateQueries({ queryKey: ["warden-hostels"] }); toast.success(vars.approved ? "Allocation approved" : "Allocation rejected"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useCreateAllocation() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: wardenApi.CreateAllocationInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "boarding_allocation");
      const result = await wardenApi.createAllocation(profile.tenant_id, input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "allocation.created", entityType: "boarding_allocation", entityId: result?.id });
      return result;
    },
    onSuccess: async () => { await queryClient.invalidateQueries({ queryKey: ["warden-stats"] }); await queryClient.invalidateQueries({ queryKey: ["warden-hostels"] }); toast.success("Student allocated"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}
