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

  const { data: operations, isLoading, error, refetch } = useQuery({
    queryKey: ["batch-operations"],
    queryFn: async () => {
      // fetchBatchOperations(type?, status?) — the first arg is the operation
      // TYPE enum, not a page size; passing 50 made the backend query DTO reject it.
      return enrollmentsApi.fetchBatchOperations();
    },
  });

  const createBatchOperation = useMutation({
    mutationFn: async (params: {
      type: enrollmentsApi.BatchOperation["type"];
      records: Array<Record<string, unknown>>;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "batch_operations");

      // API contract is createBatchOperation(type, records[]) — POST {type, records}.
      const result = await enrollmentsApi.createBatchOperation(
        params.type, params.records
      );

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "batch_operation.created", entityType: "batch_operation", entityId: result?.id,
        details: { type: params.type, totalRecords: params.records.length },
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
    // INV-TRUTH-001: expose the read failure/retry contract so list consumers
    // cannot turn a rejected batch read into a genuine empty queue.
    operations, isLoading, error, refetch,
    createBatchOperation: createBatchOperation.mutate,
    cancelBatchOperation: cancelBatchOperation.mutate,
  };
}
