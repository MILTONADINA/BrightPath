import { type AppRole } from '../auth/app-roles';
import { SyncHelperService } from './sync-helper.service';
import { canReadOfflineTable } from './sync-offline-authz';

/**
 * Pack assembly for POST /sync/offline-pack, extracted from
 * SyncOfflineController (controller cap 150 lines). Runs only after the
 * feature 39 FR-001 envelope gate admitted the journey. Every read is
 * tenant-scoped by SyncHelperService from the JWT tenant.
 */

const ALLOWED_READ_TABLES = [
  'students',
  'classes',
  'subjects',
  'staff',
] as const;
type AllowedReadTable = (typeof ALLOWED_READ_TABLES)[number];

export interface OfflinePackResult {
  data: Record<string, unknown[]>;
  deletes?: Record<string, string[]>;
  lastSync?: string;
  partial?: boolean;
  failedTables?: string[];
}

export async function assembleOfflinePack(
  helper: SyncHelperService,
  tables: readonly string[],
  tenantId: string,
  sinceIso: string | undefined,
  userRoles: readonly AppRole[],
): Promise<OfflinePackResult> {
  const data = { tables, since: sinceIso };
  const result: Record<string, unknown[]> = {};
  const deletes: Record<string, string[]> = {};
  const failedTables: string[] = [];
  const since = data.since ? new Date(data.since) : null;
  // Capture the next sync cursor BEFORE the reads, rewound by an overlap
  // margin. updated_at is stamped at statement time but a row becomes visible
  // only at COMMIT, so a write that started before this pull but commits during
  // the read assembly is not returned yet has updated_at < now — a strict
  // `updated_at > lastSync=now` (captured after the reads) would skip it
  // forever. Rewinding the cursor re-delivers recently-changed rows on the next
  // pull (idempotent upsert on the device), guaranteeing eventual delivery.
  const SYNC_OVERLAP_MS = 60_000;
  const nextCursor = new Date(Date.now() - SYNC_OVERLAP_MS).toISOString();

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
      );
      // Incremental pulls also need soft-deletions (tombstones): a row deleted
      // after the device's lastSync is excluded by the live-only predicate, so
      // without this the device keeps withdrawn students / deactivated classes
      // forever. Full pulls (since=null) rebuild fresh, so no tombstones needed.
      if (since) {
        const gone = await helper.queryTombstonesSafe(
          table,
          tenantId,
          since,
        );
        if (gone.length) deletes[table] = gone;
      }
    } catch {
      // R6-23: a transient DB error while assembling the pack must NOT be
      // masked as an empty table. Returning [] would be indistinguishable
      // from "tenant genuinely has no rows" and would let the client
      // overwrite its cache with nothing. Leave the failed table absent from
      // `data` and record it so the client can retry just that table.
      failedTables.push(table);
    }
  }

  // R6-23: only advance the sync cursor (`lastSync`) when EVERY requested
  // table succeeded. On a partial failure we surface `partial`/`failedTables`
  // and withhold `lastSync` so the client does not mark the pack as current
  // and silently lose the data it failed to fetch.
  if (failedTables.length > 0) {
    return { data: result, partial: true, failedTables };
  }

  return { data: result, deletes, lastSync: nextCursor };
}
