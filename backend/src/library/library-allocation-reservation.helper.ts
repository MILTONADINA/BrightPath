import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { auditLibraryMutation } from './library-audit.helper';
import {
  assertBorrowerInBookOrganization,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { libraryIntentDigest } from './library-intent.helper';
import {
  LibraryCustodyConflictException,
  recordLibraryIntentConflict,
  runLibraryCustodyIntent,
  type LibraryConflictContext,
} from './library-intent-conflict.helper';
import { lockLiveLibraryBorrower } from './library.helpers';
import { resolveReservationHold } from './library-reservation-policy.helper';
import {
  ALLOCATION_ROLES,
  type AllocationActor,
  assertCopyReservable,
  assertLicenceCapacity,
  lockAllocationTarget,
  readReservation,
  releaseExpiredAllocations,
  type AllocationKind,
} from './library-allocation-capacity.helper';

/**
 * US-23.4 / BP-LIBRARY-RESERVE-001 (FR-019). A reservation claims one eligible
 * copy or one licence allocation. It never records a loan or a physical
 * handover: no copy custody version, borrowing or seat row is written.
 *  - capacity is protected in the transaction: a copy takes one active
 *    reservation (partial unique index), a licence takes one reservation per
 *    free seat (seats held plus active reservations stay within the limit);
 *  - an active reservation whose expiry has passed is released by a
 *    compare-and-set from `active` to `expired`, so capacity is released once.
 * LB-07: the expiry is now + the hold of the school's published reservation
 * policy; no caller supplies it and none exists by default.
 * FR-003: the claim takes an intent_id; a replay returns the first reservation.
 */
export async function reserveLibraryAllocation(
  prisma: PrismaService,
  args: AllocationActor & {
    kind: AllocationKind;
    resourceId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    intentId: string;
  },
) {
  const { tenantId, actorUserId, kind, resourceId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    ...ALLOCATION_ROLES,
  ]);
  const digest = libraryIntentDigest('allocation.reserve', {
    kind,
    resource_id: resourceId,
    borrower_id: args.borrowerId,
    borrower_type: args.borrowerType,
  });
  let conflict: LibraryConflictContext | undefined;
  return prisma
    .$transaction(async (tx) => {
      const target = await lockAllocationTarget(
        tx,
        kind,
        resourceId,
        tenantId,
        scope,
      );
      const intentScope = {
        tenantId,
        organizationId: target.organizationId,
        operation: 'allocation.reserve',
        intentId: args.intentId,
      };
      conflict = { scope: intentScope, digest, resourceId };
      return runLibraryCustodyIntent(
        tx,
        intentScope,
        digest,
        async () => {
          const now = new Date();
          const hold = await resolveReservationHold(
            tx,
            tenantId,
            target.organizationId,
          );
          const expiresAt = new Date(
            now.getTime() + hold.holdHours * 3_600_000,
          );
          await releaseExpiredAllocations(tx, kind, resourceId, tenantId, now);
          await assertBorrowerInBookOrganization(
            tx,
            args.borrowerId,
            tenantId,
            args.borrowerType,
            target.organizationId,
          );
          await lockLiveLibraryBorrower(
            tx,
            args.borrowerId,
            tenantId,
            args.borrowerType,
            target.organizationId,
          );
          if (target.kind === 'copy') {
            await assertCopyReservable(
              tx,
              resourceId,
              tenantId,
              target.organizationId,
            );
          } else {
            await assertLicenceCapacity(tx, resourceId, tenantId, target, now);
          }
          const reservation = await tx.library_reservations.create({
            data: {
              tenant_id: tenantId,
              organization_id: target.organizationId,
              copy_id: kind === 'copy' ? resourceId : null,
              licence_id: kind === 'licence' ? resourceId : null,
              student_id:
                args.borrowerType === 'student' ? args.borrowerId : null,
              staff_id: args.borrowerType === 'staff' ? args.borrowerId : null,
              expiry_date: expiresAt,
              policy_version_id: hold.policyVersionId,
              status: 'active',
            },
          });
          await auditLibraryMutation(tx, {
            tenantId,
            actorUserId,
            schoolId: target.organizationId,
            action: 'CREATE',
            resourceType: 'LibraryReservation',
            resourceId: reservation.id,
            changes: { operation: 'allocation.reserve', kind },
          });
          return reservation;
        },
        (id) => readReservation(tx, id, tenantId),
      );
    })
    .catch(async (err: unknown) => {
      // The partial unique index on active copy reservations decides a race
      // that passed the capacity read; the loser is a conflict, not a 500, and
      // is stored as a CONFLICTED intent (FR-013).
      const failure =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
          ? new LibraryCustodyConflictException(
              'copy_reserved',
              'Copy is already reserved',
            )
          : err;
      await recordLibraryIntentConflict(prisma, conflict, failure);
      throw failure;
    });
}
