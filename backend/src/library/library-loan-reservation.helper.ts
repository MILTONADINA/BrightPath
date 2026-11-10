import {
  ConflictException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

/**
 * FR-017 (BP-LIBRARY-LOAN-001): a loan that names a reservation may consume only
 * a live reservation of its own title's school, held by the same borrower. An
 * expired, cancelled or already fulfilled reservation is stale and refused with
 * 410; a reservation held by another borrower is refused with 409; a reservation
 * of another title or school reads as absent. A consumed reservation is closed as
 * fulfilled in the loan transaction; the loan itself is still a copy custody event.
 */
export async function claimLoanReservation(
  tx: Prisma.TransactionClient,
  args: {
    reservationId: string;
    bookId: string;
    tenantId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    now: Date;
  },
) {
  const { reservationId, bookId, tenantId, borrowerId, borrowerType, now } =
    args;
  const reservation = await tx.library_reservations.findFirst({
    where: { id: reservationId, book_id: bookId, tenant_id: tenantId },
  });
  if (!reservation) throw new NotFoundException('Reservation not found');
  if (
    reservation.status !== 'active' ||
    reservation.expiry_date.getTime() <= now.getTime()
  ) {
    throw new GoneException('Reservation is stale');
  }
  const holder =
    borrowerType === 'student' ? reservation.student_id : reservation.staff_id;
  if (holder !== borrowerId) {
    throw new ConflictException('Reservation is held by another borrower');
  }
  const closed = await tx.library_reservations.updateMany({
    where: {
      id: reservationId,
      tenant_id: tenantId,
      status: 'active',
    },
    data: { status: 'fulfilled', fulfilled_date: now, updated_at: now },
  });
  if (closed.count !== 1) {
    throw new ConflictException('Reservation was already consumed');
  }
}
