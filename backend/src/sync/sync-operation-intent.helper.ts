import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ConflictException } from '@nestjs/common';
import { JoinableDbClient } from '../common/joined-transaction.helper';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';

export interface StoredOperationIntent {
  intent_id: string;
  operation_id: string;
  record_id: string;
  semantic_digest: string;
  idempotency_key: string;
  status: 'PENDING' | 'COMMITTED';
}

/** Server-derived author and leaf school stored on the intent (never client input). */
export interface IntentAuthor {
  principalId: string;
  organizationId: string | null;
}

/** Stored intent for one client intent id, predicated on the caller tenant. */
export async function findOperationIntent(
  prisma: JoinableDbClient,
  tenantId: string,
  intentId: string,
): Promise<StoredOperationIntent | null> {
  const row = await prisma.sync_operation_intents.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: {
      intent_id: true,
      operation_id: true,
      record_id: true,
      semantic_digest: true,
      idempotency_key: true,
      status: true,
    },
  });
  return row as StoredOperationIntent | null;
}

/** A replayed intent id must carry the same operation, record and digest. */
export function assertIntentMatches(
  stored: StoredOperationIntent,
  dto: SyncOperationRecordDto,
): void {
  if (
    stored.operation_id !== dto.operation_id ||
    stored.record_id !== dto.record_id ||
    stored.semantic_digest !== dto.semantic_digest ||
    stored.idempotency_key !== dto.idempotency_key
  ) {
    // CTO 09:24: the canonical registered code, as the shared
    // IdempotencyInterceptor emits it for a reused key with a different body.
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to different request content.',
    });
  }
}

/**
 * FR-011 dependency order: every declared dependency must already be COMMITTED
 * in this tenant. A missing or uncommitted dependency refuses before any claim.
 */
export async function assertDependenciesCommitted(
  prisma: JoinableDbClient,
  tenantId: string,
  dependencies: string[],
): Promise<void> {
  if (dependencies.length === 0) return;
  const distinct = Array.from(new Set(dependencies));
  const committed = await prisma.sync_operation_intents.count({
    where: {
      tenant_id: tenantId,
      intent_id: { in: distinct },
      status: 'COMMITTED',
    },
  });
  if (committed !== distinct.length) {
    throw new DomainException(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
      'A declared dependency is not committed',
    );
  }
}

/**
 * Claims the intent as PENDING before any write. Returns false when a concurrent
 * request already claimed the same intent id (createMany skips the duplicate).
 */
export async function claimOperationIntent(
  prisma: JoinableDbClient,
  tenantId: string,
  dto: SyncOperationRecordDto,
  author: IntentAuthor,
): Promise<boolean> {
  const result = await prisma.sync_operation_intents.createMany({
    data: [
      {
        tenant_id: tenantId,
        intent_id: dto.intent_id,
        operation_id: dto.operation_id,
        record_id: dto.record_id,
        semantic_digest: dto.semantic_digest,
        idempotency_key: dto.idempotency_key,
        principal_id: author.principalId,
        organization_id: author.organizationId,
        status: 'PENDING',
      },
    ],
    skipDuplicates: true,
  });
  return result.count === 1;
}

/** Marks the intent COMMITTED only after the write has succeeded. */
export async function markOperationIntentCommitted(
  prisma: JoinableDbClient,
  tenantId: string,
  intentId: string,
): Promise<void> {
  await prisma.sync_operation_intents.updateMany({
    where: { tenant_id: tenantId, intent_id: intentId, status: 'PENDING' },
    data: { status: 'COMMITTED' },
  });
}

/**
 * In-transaction audit of a committed operation (INV-CONC-002): the audit row
 * commits or rolls back with the write and the intent, so no committed
 * operation lacks its trail and no rolled-back one leaves one. Carries ids and
 * the operation name only, never the payload.
 */
export async function auditOperationCommit(
  db: JoinableDbClient,
  tenantId: string,
  author: IntentAuthor,
  dto: SyncOperationRecordDto,
): Promise<void> {
  await db.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: author.principalId,
      action: 'sync.operation.commit',
      resource_type: 'SyncOperationIntent',
      resource_id: dto.record_id,
      school_id: author.organizationId,
      changes: {
        via: 'offline-sync',
        operation_id: dto.operation_id,
        intent_id: dto.intent_id,
        sequence: dto.sequence,
      },
      status: 'success',
    },
  });
}
