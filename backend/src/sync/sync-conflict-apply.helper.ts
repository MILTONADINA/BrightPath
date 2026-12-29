import { BadRequestException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { StoredConflict } from './sync-conflict-store.helper';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { readRecordUpdatedAt } from './sync-operation-base.helper';
import { SyncOperationDescriptor } from './sync-operation-catalogue';
import { SyncUpsertService } from './sync-upsert.service';

/** Payload keys that would publish a grade; a resolution may never carry them. */
const PUBLISH_KEYS = [
  'verified_at',
  'verified_by',
  'published',
  'published_at',
  'status',
];

export interface ConflictApplyDeps {
  helper: SyncHelperService;
  upsertService: SyncUpsertService;
  deleteAuthz: SyncDeleteAuthzService;
}

/**
 * Re-applies the authored version through the domain operation, under the
 * resolver's CURRENT authority and inside the caller's transaction. The domain
 * write runs the same per-table authorization and school checks as a first
 * submission; a resolution can never publish a grade (FR-021).
 */
export async function applyAuthoredVersion(
  deps: ConflictApplyDeps,
  tx: JoinableDbClient,
  conflict: StoredConflict,
  descriptor: SyncOperationDescriptor,
  userId: string,
  roles?: string[],
): Promise<void> {
  const { table } = descriptor;
  const tenantId = conflict.tenant_id;
  if (descriptor.action === 'delete') {
    await deps.deleteAuthz.assertCanDelete(
      table,
      conflict.record_id,
      tenantId,
      userId,
      roles,
    );
    await deps.helper.softDeleteSafe(
      table,
      conflict.record_id,
      tenantId,
      userId,
      tx,
    );
    return;
  }
  const authored = conflict.authored_version as {
    payload?: Record<string, unknown>;
  } | null;
  const payload = authored?.payload ?? {};
  if (table === 'grades' && PUBLISH_KEYS.some((k) => k in payload)) {
    throw new BadRequestException(
      'A conflict resolution can never publish a grade',
    );
  }
  // The resolver explicitly chose the authored content, so it is applied on the
  // CURRENT server version: the stale-base rule is satisfied, while both
  // retained versions stay in the conflict and resolution rows.
  // FR-032: a write met by natural key sent an id that names no record; the
  // current version is then that of the record the conflict names. The runner
  // finds that record by the same key and re-authorizes it.
  const metId = (conflict.server_version as { id?: unknown } | null)?.id;
  const current =
    (await readRecordUpdatedAt(tx, table, conflict.record_id, tenantId)) ??
    (typeof metId === 'string'
      ? await readRecordUpdatedAt(tx, table, metId, tenantId)
      : null);
  await deps.upsertService.upsert(
    table,
    {
      ...payload,
      id: conflict.record_id,
      _base_updated_at: current?.toISOString(),
    },
    userId,
    tenantId,
    roles,
    tx,
  );
}
