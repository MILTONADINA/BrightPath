import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';
import {
  ALLOCATION_ROLES,
  readReservation,
  type AllocationActor,
} from './library-allocation-capacity.helper';

/**
 * US-23.4 (FR-019). Cancel is one compare-and-set from `active` to `cancelled`:
 * a replay with the same intent returns the first result, and a cancel of a row
 * that is no longer active is refused (409) so capacity is released once.
 */
export async function cancelLibraryAllocation(
  prisma: PrismaService,
  args: AllocationActor & { reservationId: string; intentId: string },
) {
  const { tenantId, actorUserId, reservationId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...ALLOCATION_ROLES,
  ]);
  return prisma.$transaction(async (tx) => {
    const reservation = await tx.library_reservations.findFirst({
      where: {
        id: reservationId,
        tenant_id: tenantId,
        book_id: null,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    if (!reservation?.organization_id) {
      throw new NotFoundException('Reservation not found');
    }
    const organizationId = reservation.organization_id;
    return runLibraryIntent(
      tx,
      {
        tenantId,
        organizationId,
        operation: 'allocation.cancel',
        intentId: args.intentId,
      },
      libraryIntentDigest('allocation.cancel', {
        reservation_id: reservationId,
      }),
      async () => {
        const changed = await tx.library_reservations.updateMany({
          where: { id: reservationId, tenant_id: tenantId, status: 'active' },
          data: { status: 'cancelled', updated_at: new Date() },
        });
        if (changed.count !== 1) {
          throw new ConflictException('Reservation is no longer active');
        }
        await auditLibraryMutation(tx, {
          tenantId,
          actorUserId,
          schoolId: organizationId,
          action: 'UPDATE',
          resourceType: 'LibraryReservation',
          resourceId: reservationId,
          changes: { operation: 'allocation.cancel', status: 'cancelled' },
        });
        const row = await readReservation(tx, reservationId, tenantId);
        if (!row) throw new NotFoundException('Reservation not found');
        return row;
      },
      async (id) => readReservation(tx, id, tenantId),
    );
  });
}
