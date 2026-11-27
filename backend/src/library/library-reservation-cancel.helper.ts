import { NotFoundException } from '@nestjs/common';
import { auditLibraryMutation } from './library-audit.helper';
import { PrismaService } from '../prisma/prisma.service';
import { resolveReservationCaller } from './library-reservation-authz.guard';
import {
  libraryReservationOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';

/** School scope, end-user ownership and the cancel CAS are one contract. */
export async function cancelScopedLibraryReservation(
  prisma: PrismaService,
  reservationId: string,
  tenantId: string,
  actorUserId: string,
) {
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    'admin',
    'librarian',
    'teacher',
    'student',
  ]);
  const organizationScope = libraryReservationOrganizationWhere(scope);
  const reservation = await prisma.library_reservations.findFirst({
    where: {
      id: reservationId,
      tenant_id: tenantId,
      ...organizationScope,
    },
    include: { library_books: { select: { organization_id: true } } },
  });
  // A copy- or licence-bound reservation has no legacy book; it is cancelled
  // through the allocation route, so it reads as absent here.
  const bookOrganizationId = reservation?.library_books?.organization_id;
  const caller =
    reservation && bookOrganizationId
      ? await resolveReservationCaller(
          prisma,
          actorUserId,
          tenantId,
          bookOrganizationId,
        )
      : null;
  if (
    !reservation ||
    !caller ||
    (caller.isEndUserOnly && reservation.student_id !== caller.ownStudentId)
  ) {
    throw new NotFoundException('Reservation not found');
  }

  await prisma.$transaction(async (tx) => {
    const changed = await tx.library_reservations.updateMany({
      where: {
        id: reservationId,
        tenant_id: tenantId,
        book_id: reservation.book_id,
        ...organizationScope,
      },
      data: { status: 'cancelled' },
    });
    if (changed.count === 0)
      throw new NotFoundException('Reservation not found');
    await auditLibraryMutation(tx, {
      tenantId,
      actorUserId,
      schoolId: bookOrganizationId ?? null,
      action: 'UPDATE',
      resourceType: 'LibraryReservation',
      resourceId: reservationId,
      changes: { operation: 'cancel', status: 'cancelled' },
    });
  });
  const { library_books: _book, ...view } = reservation;
  return { ...view, status: 'cancelled' };
}
