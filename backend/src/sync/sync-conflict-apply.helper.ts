import { BadRequestException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { StoredConflict } from './sync-conflict-store.helper';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationDescriptor } from './sync-operation-catalogue';
import { assertDeleteAtStoredVersion } from './sync-record-conflict.helper';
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
    // FR-032: the version the conflict retained is the base, as for an upsert.
    await assertDeleteAtStoredVersion(
      tx,
      table,
      conflict.record_id,
      tenantId,
      conflict.server_updated_at?.toISOString(),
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
  // The resolver chose the authored content over the server version the
  // conflict retained, so that version is the base (FR-032, PROVISIONAL). A
  // record changed since is a conflict again, never overwritten; the domain
  // write finds it by id or natural key.
  await deps.upsertService.upsert(
    table,
    {
      ...payload,
      id: conflict.record_id,
      _base_updated_at: conflict.server_updated_at?.toISOString(),
    },
    userId,
    tenantId,
    roles,
    tx,
  );
}
