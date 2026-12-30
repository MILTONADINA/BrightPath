import { DomainException } from '../common/errors/domain.exception';
import {
  JoinableDbClient,
  SERIALIZABLE_TX,
} from '../common/joined-transaction.helper';
import { PrismaService } from '../prisma/prisma.service';
import { isSyncOperationId } from './dto/sync-operation-batch-item.dto';
import {
  persistOperationConflict,
  StoredConflict,
} from './sync-conflict-store.helper';
import type { SyncableTable } from './sync-helper.service';
import {
  readConflictServerRecord,
  readRecordUpdatedAt,
} from './sync-operation-base.helper';
import { conflictFactsFrom } from './sync-operation-conflict-result';
import { semanticDigest } from './sync-operation-digest.helper';
import { readConflictSchool } from './sync-operation-school.helper';
import { softDeleteSyncRecord } from './sync-soft-delete.helper';
import { isStoredVersion, throwSyncConflict } from './sync-upsert.helpers';

/** A /sync/record write that was refused: what the phone authored. */
export interface RefusedRecordWrite {
  table: SyncableTable;
  action: 'upsert' | 'delete';
  recordId: string;
  payload: Record<string, unknown>;
  base: unknown;
  tenantId: string;
  userId: string;
}

/**
 * The record routes carry no client intent id, so the conflict's identity is
 * derived from the refused request and the server version it met: a resend
 * finds the stored conflict, and a newer server version is a new one.
 */
function conflictIntentId(
  operationId: string,
  write: RefusedRecordWrite,
  serverUpdatedAt: string | null,
): string {
  const hex = semanticDigest(operationId, write.recordId, {
    principal_id: write.userId,
    base_version: write.base ?? null,
    server_updated_at: serverUpdatedAt,
    payload: write.payload,
  });
  const variant = ((parseInt(hex[16], 16) & 3) | 8).toString(16);
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `8${hex.slice(13, 16)}`,
    `${variant}${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

/**
 * FR-032: a record-route 409 also names the server conflict it stored, in the
 * intents path's store, so GET /sync/conflicts/:id and its resolution serve it.
 * Any other error, and a kind the sync catalogue does not accept (its conflict
 * could never be read), is returned unchanged.
 */
export async function nameRecordConflict(
  prisma: PrismaService,
  err: unknown,
  write: RefusedRecordWrite,
): Promise<unknown> {
  const facts = conflictFactsFrom(err);
  const operationId = `${write.table}.${write.action}`;
  if (
    !facts ||
    !(err instanceof DomainException) ||
    !isSyncOperationId(operationId)
  ) {
    return err;
  }
  const { tenantId, userId, recordId, payload, table } = write;
  const targetId = facts.serverId ?? recordId;
  const conflict = {
    tenantId,
    principalId: userId,
    organizationId: await readConflictSchool(
      prisma,
      table,
      targetId,
      payload,
      tenantId,
      userId,
    ),
    table,
    payload,
    serverVersion:
      facts.serverVersion ??
      (await readConflictServerRecord(prisma, table, targetId, tenantId)),
    serverUpdatedAt: facts.serverUpdatedAt,
  };
  const dto = {
    intent_id: conflictIntentId(operationId, write, facts.serverUpdatedAt),
    operation_id: operationId,
    record_id: recordId,
    base_version: typeof write.base === 'string' ? write.base : undefined,
  };
  const stored: StoredConflict = await persistOperationConflict(prisma, {
    ...conflict,
    dto,
  });
  // A derived id another principal already holds is never handed out as ours.
  const own = stored.principal_id === userId && stored.record_id === recordId;
  return new DomainException(err.code, err.message, {
    ...err.details,
    ...(own ? { conflict_id: stored.id } : {}),
  });
}

/** The server version of a record a delete was refused for. */
async function refuseDelete(
  tx: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
  updatedAt: Date,
): Promise<never> {
  const record = await readConflictServerRecord(tx, table, id, tenantId);
  return throwSyncConflict(record ?? { id, updated_at: updatedAt });
}

/**
 * FR-032: refuses, with the server's current version, a delete of an existing
 * record whose base is not the exact stored version. Call it in the delete's
 * serializable transaction, after the delete is authorized, so the answer is no
 * existence oracle.
 */
export async function assertDeleteAtStoredVersion(
  tx: JoinableDbClient,
  table: SyncableTable,
  id: string,
  tenantId: string,
  base: string | undefined,
): Promise<void> {
  const updatedAt = await readRecordUpdatedAt(tx, table, id, tenantId);
  if (updatedAt && !isStoredVersion(updatedAt, base)) {
    await refuseDelete(tx, table, id, tenantId, updatedAt);
  }
}

/**
 * FR-032: a sync delete of an existing record proceeds only when its base is
 * the exact stored version. The version read and the delete are one
 * serializable unit. The caller has already authorized the delete.
 */
export function deleteSyncRecordAtBase(
  prisma: PrismaService,
  table: SyncableTable,
  id: string,
  tenantId: string,
  userId: string,
  base: string | undefined,
): Promise<void> {
  return prisma.$transaction(async (tx) => {
    await assertDeleteAtStoredVersion(tx, table, id, tenantId, base);
    await softDeleteSyncRecord(tx, table, id, tenantId, userId);
  }, SERIALIZABLE_TX);
}
