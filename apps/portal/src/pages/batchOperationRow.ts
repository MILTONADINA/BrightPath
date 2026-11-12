import type { BatchOperation as ApiBatchOperation } from "@/hooks/useBatchOperations";

/**
 * Display row for a batch operation. The backend returns raw `batch_operations`
 * rows (operation_type, entity_type, failed_records), which the client API type
 * does not declare; read them defensively and fall back to the declared fields.
 */
export interface BatchOperationRow {
  id: string;
  operation_type: string;
  entity_type: string;
  status: string;
  total_records: number;
  processed_records: number;
  failed_records: number;
  created_at: string;
  started_at?: string;
  completed_at?: string;
}

export function toBatchOperationRow(op: ApiBatchOperation): BatchOperationRow {
  const raw: Record<string, unknown> = { ...op };
  const str = (key: string): string | undefined => {
    const value = raw[key];
    return typeof value === "string" ? value : undefined;
  };
  const num = (key: string): number | undefined => {
    const value = raw[key];
    return typeof value === "number" ? value : undefined;
  };
  return {
    id: op.id,
    operation_type: str("operation_type") ?? op.type,
    entity_type: str("entity_type") ?? "",
    status: op.status,
    total_records: op.total_records,
    processed_records: op.processed_records,
    failed_records: num("failed_records") ?? op.error_count ?? 0,
    created_at: op.created_at,
    started_at: op.started_at,
    completed_at: op.completed_at,
  };
}
