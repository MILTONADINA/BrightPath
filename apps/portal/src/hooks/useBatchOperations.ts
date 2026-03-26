import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as enrollmentsApi from "@/lib/api/enrollments";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types from API
export type { BatchOperation } from "@/lib/api/enrollments";

export function useBatchOperations() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: operations, isLoading } = useQuery({
    queryKey: ["batch-operations"],
    queryFn: async () => {
      return enrollmentsApi.fetchBatchOperations(50);
    },
  });

  const createBatchOperation = useMutation({
    mutationFn: async (params: {
      operation_type: string; entity_type: string; total_records: number; parameters: Record<string, unknown>;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "batch_operations");

      const result = await enrollmentsApi.createBatchOperation(
        profile.tenant_id, params.operation_type, params.entity_type, params.total_records, params.parameters
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "batch_operation.created", entityType: "batch_operation", entityId: result?.id,
        details: { operationType: params.operation_type, totalRecords: params.total_records },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-operations"] });
      toast({ title: "Batch Operation Queued", description: "Operation has been scheduled for processing" });
    },
    onError: (error: Error) => {
      toast({ title: "Error creating batch operation", description: error.message, variant: "destructive" });
    },
  });

  const cancelBatchOperation = useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "batch_operations", id);

      const result = await enrollmentsApi.cancelBatchOperation(id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "batch_operation.cancelled", entityType: "batch_operation", entityId: id,
        details: { cancelled: true },
      });

      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-operations"] });
      toast({ title: "Operation Cancelled", description: "Batch operation has been cancelled" });
    },
    onError: (error: Error) => {
      toast({ title: "Error cancelling operation", description: error.message, variant: "destructive" });
    },
  });

  return {
    operations, isLoading,
    createBatchOperation: createBatchOperation.mutate,
    cancelBatchOperation: cancelBatchOperation.mutate,
  };
}
