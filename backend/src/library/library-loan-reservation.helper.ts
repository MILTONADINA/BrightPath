import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

export type LoanCopyTarget = {
  id: string;
  title_id: string;
  organization_id: string;
};

/**
 * FR-017 (BP-LIBRARY-LOAN-001): a loan that names a reservation may consume only
 * a live copy or title reservation of the copy's own school, held by the same
 * borrower. A licence allocation, or a title reservation for another title, is a
 * LICENCE_MISMATCH (409 with that code): a physical loan never consumes a licence
 * seat. A reservation of another school reads as absent. An expired, cancelled or
 * already fulfilled reservation is stale (410); one held by another borrower is
 * 409. A consumed reservation is closed as fulfilled in the loan transaction.
 */
export async function claimLoanReservation(
  tx: Prisma.TransactionClient,
  args: {
    reservationId: string;
    copy: LoanCopyTarget;
    tenantId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    now: Date;
  },
) {
  const { reservationId, copy, tenantId, borrowerId, borrowerType, now } = args;
  const reservation = await tx.library_reservations.findFirst({
    where: { id: reservationId, tenant_id: tenantId },
  });
  if (!reservation) throw new NotFoundException('Reservation not found');
  const legacyBook = reservation.book_id
    ? await tx.library_books.findFirst({
        where: { id: reservation.book_id, tenant_id: tenantId },
        select: { organization_id: true, title_id: true },
      })
    : null;
  const school = legacyBook?.organization_id ?? reservation.organization_id;
  if (school !== copy.organization_id) {
    throw new NotFoundException('Reservation not found');
  }
  if (reservation.licence_id) {
    throw licenceMismatch();
  }
  if (reservation.copy_id) {
    if (reservation.copy_id !== copy.id) {
      throw new ConflictException('Reservation is held for another copy');
    }
  } else if (legacyBook?.title_id !== copy.title_id) {
    throw licenceMismatch();
  }
  if (
    reservation.status !== 'active' ||
    reservation.expiry_date.getTime() <= now.getTime()
  ) {
    throw new DomainException(
      ErrorCode.LIBRARY_RESERVATION_STALE,
      'Reservation is stale',
    );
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

function licenceMismatch() {
  return new DomainException(
    ErrorCode.LICENCE_MISMATCH,
    'Reservation is a licence or is for another title',
  );
}
