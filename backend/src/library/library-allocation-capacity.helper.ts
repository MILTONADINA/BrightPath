import { GoneException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { lockLicence } from './library-licence-lock.helper';
import { LibraryCustodyConflictException } from './library-intent-conflict.helper';

/**
 * US-23.4 / BP-LIBRARY-RESERVE-001 (FR-019). Scope lookups and capacity rules
 * shared by the reserve and cancel paths. Every read is predicated on the tenant
 * and the caller's school scope; each write is a compare-and-set.
 */
export type AllocationKind = 'copy' | 'licence';

export interface AllocationActor {
  tenantId: string;
  actorUserId: string;
}

export const ALLOCATION_ROLES = ['admin', 'librarian'] as const;

/** The locked target of one allocation, in the caller's school scope. */
export type LockedTarget =
  | { kind: 'copy'; organizationId: string }
  | {
      kind: 'licence';
      organizationId: string;
      expiresAt: Date;
      concurrencyLimit: number;
    };

/** Locks the target row in the caller's transaction and returns it in scope. */
export async function lockAllocationTarget(
  tx: Prisma.TransactionClient,
  kind: AllocationKind,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<LockedTarget> {
  if (kind === 'licence') {
    const licence = await lockLicence(tx, id, tenantId, scope);
    return {
      kind,
      organizationId: licence.organization_id,
      expiresAt: licence.expires_at,
      concurrencyLimit: licence.concurrency_limit,
    };
  }
  const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.library_copies
    WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
    FOR UPDATE
  `);
  if (!locked.length) throw new NotFoundException('Copy not found');
  const copy = await tx.library_copies.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
  });
  if (!copy) throw new NotFoundException('Copy not found');
  return { kind, organizationId: copy.organization_id };
}

/** Releases every active reservation of this target whose expiry has passed. */
export async function releaseExpiredAllocations(
  tx: Prisma.TransactionClient,
  kind: AllocationKind,
  id: string,
  tenantId: string,
  now: Date,
): Promise<void> {
  await tx.library_reservations.updateMany({
    where: {
      tenant_id: tenantId,
      status: 'active',
      expiry_date: { lte: now },
      ...(kind === 'copy' ? { copy_id: id } : { licence_id: id }),
    },
    data: { status: 'expired', updated_at: now },
  });
}

/** A copy is reservable when it is available, not retired and not on loan. */
export async function assertCopyReservable(
  tx: Prisma.TransactionClient,
  copyId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const copy = await tx.library_copies.findFirst({
    where: { id: copyId, tenant_id: tenantId, organization_id: organizationId },
    select: { status: true, retired_at: true },
  });
  if (!copy || copy.status !== 'available' || copy.retired_at) {
    throw new LibraryCustodyConflictException(
      'copy_unavailable',
      'Copy is not available to reserve',
    );
  }
  const open = await tx.library_borrowings.findFirst({
    where: { tenant_id: tenantId, copy_id: copyId, returned_date: null },
    select: { id: true },
  });
  if (open) {
    throw new LibraryCustodyConflictException(
      'copy_on_loan',
      'Copy is already on loan',
    );
  }
}

/** Seats held plus active reservations may not exceed the concurrency limit. */
export async function assertLicenceCapacity(
  tx: Prisma.TransactionClient,
  licenceId: string,
  tenantId: string,
  target: { expiresAt: Date; concurrencyLimit: number },
  now: Date,
): Promise<void> {
  if (target.expiresAt.getTime() <= now.getTime()) {
    throw new GoneException('Licence has expired');
  }
  const seated = await tx.library_licence_seats.count({
    where: { tenant_id: tenantId, licence_id: licenceId, released_at: null },
  });
  const held = await tx.library_reservations.count({
    where: { tenant_id: tenantId, licence_id: licenceId, status: 'active' },
  });
  if (seated + held >= target.concurrencyLimit) {
    throw new LibraryCustodyConflictException(
      'licence_capacity',
      'Licence capacity is taken',
    );
  }
}

export async function readReservation(
  tx: Prisma.TransactionClient,
  id: string,
  tenantId: string,
) {
  return tx.library_reservations.findFirst({
    where: { id, tenant_id: tenantId, book_id: null },
  });
}
