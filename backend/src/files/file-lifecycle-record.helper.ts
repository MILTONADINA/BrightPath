import { randomUUID } from 'crypto';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertFileTransition,
  FileLifecycleScope,
  FileLifecycleState,
} from './file-lifecycle.types';

export type LifecycleClient = Pick<Prisma.TransactionClient, 'file_records'>;

export type LifecycleFileRow = Awaited<
  ReturnType<Prisma.TransactionClient['file_records']['findFirstOrThrow']>
>;

/** Tenant + exact school leaf + live row: the predicate of every lifecycle query. */
export function scopedFileWhere(
  scope: Pick<FileLifecycleScope, 'tenantId' | 'organizationId'>,
  fileId: string,
): Prisma.file_recordsWhereInput {
  return {
    id: fileId,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    deleted_at: null,
  };
}

export async function findScopedFile(
  client: LifecycleClient,
  scope: Pick<FileLifecycleScope, 'tenantId' | 'organizationId'>,
  fileId: string,
): Promise<LifecycleFileRow> {
  const row = await client.file_records.findFirst({
    where: scopedFileWhere(scope, fileId),
  });
  if (!row) {
    throw new DomainException(ErrorCode.FILE_NOT_FOUND, 'File not found');
  }
  return row;
}

/**
 * Compare-and-set state transition: the update predicates the expected prior
 * state inside the database call, so a lost-response retry or a concurrent
 * step never applies twice. Returns false when another writer won.
 */
export async function compareAndSetFileState(
  client: LifecycleClient,
  scope: Pick<FileLifecycleScope, 'tenantId' | 'organizationId'>,
  fileId: string,
  from: FileLifecycleState,
  to: FileLifecycleState,
  data: Prisma.file_recordsUpdateManyMutationInput = {},
): Promise<boolean> {
  assertFileTransition(from, to);
  const result = await client.file_records.updateMany({
    where: { ...scopedFileWhere(scope, fileId), lifecycle_state: from },
    data: { ...data, lifecycle_state: to, state_changed_at: new Date() },
  });
  return result.count === 1;
}

/**
 * Move an object to CONFLICT with an explicit conflict identity (FR-006) and
 * throw the typed conflict. The verified digest is preserved; no mutable
 * staging version can become usable.
 */
export async function quarantineWithConflict(
  client: LifecycleClient,
  scope: Pick<FileLifecycleScope, 'tenantId' | 'organizationId'>,
  row: LifecycleFileRow,
  reason: string,
): Promise<never> {
  const conflictId = randomUUID();
  await compareAndSetFileState(
    client,
    scope,
    row.id,
    row.lifecycle_state as FileLifecycleState,
    'CONFLICT',
    { conflict_id: conflictId, conflict_reason: reason },
  );
  throw new DomainException(
    ErrorCode.FILE_DIGEST_CONFLICT,
    'The file needs review before it can be used.',
    { conflictId },
  );
}
