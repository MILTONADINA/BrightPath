/**
 * Matron Dashboard Hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as matronApi from "@/lib/api/matron";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type { MatronStats, WelfareRecord, BoardingStudent, CreateWelfareInput } from "@/lib/api/matron";

export function useMatronStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["matron-stats", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return matronApi.fetchMatronStats(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useMatronDormitories() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["matron-dormitories", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return matronApi.fetchDormitories(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000, // 10 minutes
  });
}

export function useWelfareRecords(limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["welfare-records", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return matronApi.fetchWelfareRecords(profile.tenant_id, limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}

export function useBoardingStudents(searchTerm?: string, limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["matron-students", profile?.tenant_id, searchTerm],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return matronApi.fetchBoardingStudents(profile.tenant_id, searchTerm, limit); },
    enabled: !!profile?.tenant_id && !!searchTerm,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useUpdateWelfareStatus() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ recordId, status }: { recordId: string; status: 'open' | 'in_progress' | 'resolved' }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "update", "welfare_record", recordId);
      const result = await matronApi.updateWelfareStatus(recordId, status);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: `welfare.${status}`, entityType: "welfare_record", entityId: recordId });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["welfare-records"] }); queryClient.invalidateQueries({ queryKey: ["matron-stats"] }); toast.success("Status updated"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

export function useCreateWelfareRecord() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: Omit<matronApi.CreateWelfareInput, "requestedBy">) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "welfare_record");
      const result = await matronApi.createWelfareRecord(profile.tenant_id, { ...input, requestedBy: profile.id });
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "welfare.created", entityType: "welfare_record", entityId: result?.id });
      return result;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["welfare-records"] }); queryClient.invalidateQueries({ queryKey: ["matron-stats"] }); toast.success("Welfare record created"); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}
