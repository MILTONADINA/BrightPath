import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type SyncLeasePartition,
  type SyncLeaseRevocationReason,
  type SyncLeaseRow,
  isNarrowed,
  leasePartitionKey,
} from './sync-authorization-lease.policy';

export type LeaseTx = Prisma.TransactionClient;

export const LEASE_SELECT = {
  id: true,
  issued_at: true,
  expires_at: true,
  revoked_at: true,
  revocation_reason: true,
  expiry_recorded_at: true,
  relationship_version: true,
} as const;

export type LeaseAuditAction =
  | 'sync.lease.issued'
  | 'sync.lease.revoked'
  | 'sync.lease.expired';

/** The lease row predicate: tenant AND school AND principal AND dataset. */
export function partitionWhere(partition: SyncLeasePartition) {
  return {
    tenant_id: partition.tenantId,
    organization_id: partition.schoolId,
    principal_id: partition.principalId,
    dataset_id: partition.datasetId,
    partition_key: leasePartitionKey(partition),
  };
}

/** Atomic audit row written in the same transaction as the lease change. */
export async function writeLeaseAudit(
  tx: LeaseTx,
  partition: SyncLeasePartition,
  action: LeaseAuditAction,
  leaseId: string,
  changes: Record<string, string | null>,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: partition.tenantId,
      user_id: partition.principalId,
      action,
      resource_type: 'SyncAuthorizationLease',
      resource_id: leaseId,
      changes: { dataset_id: partition.datasetId, ...changes },
      status: 'success',
    },
  });
}

export interface LeaseEnding {
  state: 'EXPIRED' | 'REVOKED';
  reason: SyncLeaseRevocationReason | 'EXPIRED';
  lease: SyncLeaseRow;
}

/**
 * Ends a live lease on this authenticated observation when its scope was
 * revoked (currentVersion null), its server expiry passed, or its relationship
 * version changed. The update is guarded on the lease still being live, so a
 * concurrent observer cannot end it twice or audit it twice. Returns null when
 * the lease stays ACTIVE.
 */
export async function endLeaseIfInvalid(
  tx: LeaseTx,
  partition: SyncLeasePartition,
  lease: SyncLeaseRow,
  currentVersion: string | null,
  now: Date,
): Promise<LeaseEnding | null> {
  if (lease.revoked_at || lease.expiry_recorded_at) return null;
  const live = {
    id: lease.id,
    ...partitionWhere(partition),
    revoked_at: null,
    expiry_recorded_at: null,
  };
  if (currentVersion !== null && lease.expires_at.getTime() <= now.getTime()) {
    const done = await tx.sync_authorization_leases.updateMany({
      where: live,
      data: { expiry_recorded_at: now, updated_at: now },
    });
    if (done.count === 1) {
      await writeLeaseAudit(tx, partition, 'sync.lease.expired', lease.id, {
        expires_at: lease.expires_at.toISOString(),
      });
    }
    return {
      state: 'EXPIRED',
      reason: 'EXPIRED',
      lease: { ...lease, expiry_recorded_at: now },
    };
  }
  let reason: SyncLeaseRevocationReason | null = null;
  if (currentVersion === null) reason = 'SCOPE_REVOKED';
  else if (currentVersion !== lease.relationship_version) {
    reason = isNarrowed(lease.relationship_version, currentVersion)
      ? 'SCOPE_NARROWED'
      : 'RELATIONSHIP_CHANGED';
  }
  if (reason === null) return null;
  const done = await tx.sync_authorization_leases.updateMany({
    where: live,
    data: { revoked_at: now, revocation_reason: reason, updated_at: now },
  });
  if (done.count === 1) {
    await writeLeaseAudit(tx, partition, 'sync.lease.revoked', lease.id, {
      reason,
    });
  }
  return {
    state: 'REVOKED',
    reason,
    lease: { ...lease, revoked_at: now, revocation_reason: reason },
  };
}

export type LeaseRenewRefusal = 'MISSING' | 'REVOKED' | 'EXPIRED' | 'UNAVAILABLE';

/** Coded refusal for a renewal that did not happen (after the tx commits). */
export function leaseRenewRefusal(kind: LeaseRenewRefusal): Error {
  switch (kind) {
    case 'MISSING':
      return new NotFoundException('Record not found');
    case 'REVOKED':
      return new DomainException(
        ErrorCode.SYNC_LEASE_REVOKED,
        'Authorization lease was revoked; lock the cached partition',
      );
    case 'EXPIRED':
      return new DomainException(
        ErrorCode.SYNC_LEASE_EXPIRED,
        'Authorization lease expired; lock the cached partition and preload again',
      );
    default:
      return new DomainException(
        ErrorCode.SYNC_LEASE_UNAVAILABLE,
        'Authorization lease duration is not decided; no lease can be renewed',
      );
  }
}
