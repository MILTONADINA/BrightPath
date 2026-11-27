import { type AppRole } from '../auth/app-roles';
import { SyncHelperService } from './sync-helper.service';
import { OfflinePackRequestDto } from './dto/offline-pack-request.dto';
import {
  ALLOWED_READ_TABLES,
  canReadOfflineTable,
  type AllowedReadTable,
} from './sync-offline-authz';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import {
  nextPullCheckpoint,
  resolvePullRequest,
} from './sync-pull-cursor.helper';

/**
 * Pack assembly for POST /sync/offline-pack, extracted from
 * SyncOfflineController (controller cap 150 lines). Runs only after the
 * feature 39 FR-001 envelope gate admitted the journey. Every read is
 * predicated on the JWT tenant AND the verified leaf-school scope
 * (resolvePullScope, ADR-006), and resumes only from a signed cursor bound to
 * (principal, tenant, school, dataset, schema) (feature 57 FR-016, FR-017).
 */

export interface OfflinePackResult {
  data: Record<string, unknown[]>;
  deletes?: Record<string, string[]>;
  lastSync?: string;
  cursor?: string;
  partial?: boolean;
  failedTables?: string[];
}

export async function assembleOfflinePack(
  helper: SyncHelperService,
  cursors: SyncPullCursorService,
  data: OfflinePackRequestDto,
  tenantId: string,
  userId: string,
  userRoles: readonly AppRole[],
): Promise<OfflinePackResult> {
  const scope = await helper.resolvePullScope(tenantId, userId, data.school_id);
  const { binding, since } = resolvePullRequest(
    cursors,
    data,
    userId,
    tenantId,
  );
  const result: Record<string, unknown[]> = {};
  const deletes: Record<string, string[]> = {};
  const failedTables: string[] = [];
  const nextCursor = nextPullCheckpoint();

  for (const table of data.tables) {
    if (!ALLOWED_READ_TABLES.includes(table as AllowedReadTable)) {
      continue;
    }
    // SECURITY (sync-push-authz): gate roster tables (students/staff) to the
    // same roles the online list endpoints allow. A caller without the role
    // gets the table omitted (no roster, no directory) rather than a dump.
    if (!canReadOfflineTable(table, userRoles as AppRole[])) {
      continue;
    }
    try {
      result[table] = await helper.queryTableSafe(
        table,
        tenantId,
        since,
        scope,
      );
      // Incremental pulls also need soft-deletions (tombstones): a row deleted
      // after the device's checkpoint is excluded by the live-only predicate,
      // so without this the device keeps withdrawn students / deactivated
      // classes forever. Full pulls (since=null) rebuild fresh.
      if (since) {
        const gone = await helper.queryTombstonesSafe(
          table,
          tenantId,
          since,
          scope,
        );
        if (gone.length) deletes[table] = gone;
      }
    } catch {
      // R6-23: a transient DB error while assembling the pack must NOT be
      // masked as an empty table. Leave the failed table absent from `data`
      // and record it so the client can retry just that table.
      failedTables.push(table);
    }
  }

  // R6-23: only advance the checkpoint when EVERY requested table succeeded;
  // on a partial failure no cursor is issued, so the device never advances
  // past data it failed to fetch (FR-016).
  if (failedTables.length > 0) {
    return { data: result, partial: true, failedTables };
  }
  const cursor = cursors.issue(binding, nextCursor);
  return { data: result, deletes, lastSync: nextCursor, cursor };
}
