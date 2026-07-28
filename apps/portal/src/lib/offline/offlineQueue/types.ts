export const DB_NAME = "BrightPathOfflineQueue";
export const DB_VERSION = 1;
export const QUEUE_STORE = "operations";

export type ConflictResolutionStrategy = "last-write-wins" | "server-wins" | "client-wins" | "manual";

export interface QueuedOperation {
  id: string;
  type: "create" | "update" | "delete";
  table: string;
  data: unknown;
  timestamp: number;
  retries: number;
  lastError?: string;
  status: "pending" | "syncing" | "failed" | "conflicted";
  syncStartedAt?: number;
  conflictResolution?: ConflictResolutionStrategy;
  serverVersion?: unknown;
  metadata?: {
    tenant_id?: string;
    school_id?: string;
    user_id?: string;
    description?: string;
  };
}
