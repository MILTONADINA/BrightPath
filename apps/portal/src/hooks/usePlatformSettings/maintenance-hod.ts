/**
 * HOD audit hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchOrphanedHODs,
  fetchDepartmentsForAudit,
  assignHodToDepartment,
} from "@/lib/api/platform";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

// ============================================================================
// HOD AUDIT HOOKS
// ============================================================================

export function useOrphanedHODs() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["orphaned-hods", profile?.tenant_id],
    queryFn: () => fetchOrphanedHODs(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useDepartmentsForAudit() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["departments", profile?.tenant_id],
    queryFn: () => fetchDepartmentsForAudit(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
    staleTime: 60 * 60 * 1000,
  });
}

export function useBulkAssignHODs() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (assignments: Array<{ hodId: string; departmentId: string }>) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "department");

      const results = [];
      for (const { hodId, departmentId } of assignments) {
        const result = await assignHodToDepartment(hodId, departmentId);
        results.push({ hodId, departmentId, ...result });
      }

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "hod.bulk_assigned",
        entityType: "department_hod",
        entityId: "bulk",
        details: { count: assignments.length, assignments },
      });

      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.success).length;
      const failCount = results.length - successCount;

      if (successCount > 0) {
        toast.success(`${successCount} HOD(s) assigned successfully`);
      }
      if (failCount > 0) {
        toast.error(`${failCount} assignment(s) failed`);
      }
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["orphaned-hods"] }),
        queryClient.invalidateQueries({ queryKey: ["departments"] }),
      ]);
    },
    onError: (error: Error) => {
      toast.error(`Bulk assignment failed: ${error.message}`);
    },
  });
}
