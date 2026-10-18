/**
 * BPA-LIBRARY reservation lifecycle (BP-LIBRARY-RESERVE-001).
 *
 * A reservation is a claim on one copy or one licence seat. It is never a loan
 * and never a physical handover. A copy claim moves the copy AVAILABLE ->
 * RESERVED by compare-and-set; a licence seat is claimed by moving the licence
 * version while the live seat count (a count of active, unexpired claims, never
 * a stored counter) is below the concurrency limit. Cancel and expiry release
 * that capacity exactly once: the reservation status is itself a
 * compare-and-set, so a replay finds it already released and changes nothing.
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  assertLibraryActor,
  appendLibraryAudit,
  libraryNotFound,
  libraryOk,
  runLibraryIntent,
  type LibraryActor,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import { resolveLibraryBorrowerActor } from './library-reservation-authz.guard';
import {
  readReservation,
  releaseReservation,
  reservationOrganizationId,
} from './library-reservation-core.helper';

export * from './library-reservation-core.helper';
export * from './library-reservation-expiry.helper';
export * from './library-reservation-reserve.helper';

/**
 * Cancel a reservation. A replay (another cancel, or a cancel after expiry)
 * finds the reservation already released and returns its current state without
 * releasing capacity a second time.
 */
export function cancelLibraryReservation(
  prisma: PrismaService,
  actor: LibraryActor,
  reservationId: string,
  intentId: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.reserve',
    );
    const reservation = await prisma.library_reservations.findFirst({
      where: {
        id: reservationId,
        tenant_id: actor.tenantId,
        target_kind: { not: null },
        ...libraryRecordScopeWhere<Prisma.library_reservationsWhereInput>(
          scope,
        ),
      },
    });
    if (!reservation) {
      throw libraryNotFound(
        'library.reservation.cancel',
        actor,
        'Reservation not found',
      );
    }
    const organizationId = reservationOrganizationId(reservation);
    const who = await resolveLibraryBorrowerActor(
      prisma,
      actor,
      organizationId,
    );
    const ownsIt =
      who.own !== null &&
      (who.own.type === 'student'
        ? reservation.student_id === who.own.id
        : reservation.staff_id === who.own.id);
    if (!who.delegated && !ownsIt) {
      throw libraryNotFound(
        'library.reservation.cancel',
        actor,
        'Reservation not found',
        'STANDING_MISS',
      );
    }
    const ctx = { actor, organizationId, intentId };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.reservation.cancel',
        input: { reservationId },
      },
      async (tx) => {
        const released = await releaseReservation(
          tx,
          ctx,
          reservation,
          'cancelled',
        );
        if (released) {
          await appendLibraryAudit(
            tx,
            ctx,
            'library.reservation.cancelled',
            'library_reservation',
            reservationId,
          );
        }
        return libraryOk(
          await readReservation(
            tx,
            actor.tenantId,
            organizationId,
            reservationId,
          ),
          reservationId,
        );
      },
      (client, id) =>
        readReservation(client, actor.tenantId, organizationId, id),
    );
  });
}
