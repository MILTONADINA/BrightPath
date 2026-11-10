import { Prisma } from '@prisma/client';
import { StoredConflict } from './sync-conflict-store.helper';

export const SYNC_CONFLICT_VIEW_VERSION = 'FR-021.v1' as const;

export interface ConflictResolutionRow {
  conflict_version: number;
  resolver_id: string;
  action: string;
  intent_id: string;
  authored_version: Prisma.JsonValue;
  server_version: Prisma.JsonValue | null;
  created_at: Date;
}

/**
 * The conflict as a resolver sees it: both retained versions side by side, the
 * domain conflict class, and the append-only resolution history. The version to
 * resolve next is one past the last appended resolution.
 */
export function conflictView(
  conflict: StoredConflict,
  resolutions: ConflictResolutionRow[],
) {
  return {
    conflict_version: SYNC_CONFLICT_VIEW_VERSION,
    conflict_id: conflict.id,
    intent_id: conflict.intent_id,
    operation_id: conflict.operation_id,
    record_id: conflict.record_id,
    conflict_class: conflict.conflict_class,
    authored_version: conflict.authored_version,
    server_version: conflict.server_version,
    server_updated_at: conflict.server_updated_at?.toISOString() ?? null,
    state: resolutions.length === 0 ? 'OPEN' : 'RESOLVED',
    resolution_version: resolutions.length + 1,
    resolutions: resolutions.map((r) => ({
      resolution_version: r.conflict_version,
      action: r.action,
      resolver_id: r.resolver_id,
      intent_id: r.intent_id,
      authored_version: r.authored_version,
      server_version: r.server_version,
      resolved_at: r.created_at.toISOString(),
    })),
  };
}

/** Result of one appended resolution: both versions stay in the record. */
export function resolutionResult(
  conflict: StoredConflict,
  row: ConflictResolutionRow,
) {
  return {
    conflict_version: SYNC_CONFLICT_VIEW_VERSION,
    conflict_id: conflict.id,
    resolution_version: row.conflict_version,
    next_resolution_version: row.conflict_version + 1,
    action: row.action,
    resolver_id: row.resolver_id,
    intent_id: row.intent_id,
    authored_version: row.authored_version,
    server_version: row.server_version,
    resolved_at: row.created_at.toISOString(),
    // A resolution never publishes a grade: a draft stays a draft (FR-021).
    published: false as const,
  };
}
