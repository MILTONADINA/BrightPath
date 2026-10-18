import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import * as staffApi from "@/lib/api/staff";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { HODAssignment } from "@/lib/api/staff";

interface AssignHODParams {
  departmentId: string;
  newHodId: string;
  reason?: string;
}

export function useAssignHOD() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ departmentId, newHodId, reason }: AssignHODParams) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      // Authorization check
      await requirePermission(profile.id, "update", "staff");

      const result = await staffApi.assignHOD(departmentId, newHodId, reason);

      // Audit log
      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "hod.assigned",
        entityType: "department",
        entityId: departmentId,
        details: { newHodId, reason },
      });

      return result;
    },
    onSuccess: () => {
      toast.success("HOD assigned successfully");
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ["departments"] }),
        queryClient.invalidateQueries({ queryKey: ["hod-assignments"] }),
        queryClient.invalidateQueries({ queryKey: ["user-roles"] }),
      ]);
    },
    onError: (error: Error) => {
      toast.error("Failed to assign HOD", {
        description: error.message,
      });
    },
  });
}

/**
 * Lists HOD assignments for the current tenant. Runs unconditionally; the
 * optional `departmentId` narrows to a single department (never a school id).
 */
export function useHODAssignments(departmentId?: string) {
  return useQuery({
    queryKey: ["hod-assignments", departmentId ?? "all"],
    queryFn: () => staffApi.fetchHODAssignments(departmentId),
    enabled: true,
  });
}
