import type { BatchOperation as ApiBatchOperation } from "@/hooks/useBatchOperations";

/**
 * Display row for a batch operation. The API type mirrors the nullable
 * `batch_operations` row; the nullable status and counters fall back to the
 * column defaults (status 'pending', counters 0) declared in the schema.
 */
export interface BatchOperationRow {
  id: string;
  operation_type: string;
  entity_type: string;
  status: string;
  total_records: number;
  processed_records: number;
  failed_records: number;
  created_at: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export function toBatchOperationRow(op: ApiBatchOperation): BatchOperationRow {
  return {
    id: op.id,
    operation_type: op.operation_type,
    entity_type: op.entity_type,
    status: op.status ?? "pending",
    total_records: op.total_records ?? 0,
    processed_records: op.processed_records ?? 0,
    failed_records: op.failed_records ?? 0,
    created_at: op.created_at,
    started_at: op.started_at,
    completed_at: op.completed_at,
  };
}
