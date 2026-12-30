import { ConflictException, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { claimLoanReservation } from './library-loan-reservation.helper';

const copy = { id: 'copy-1', title_id: 'title-1', organization_id: 'school-1' };
const now = new Date('2026-06-01T00:00:00Z');
const future = new Date('2026-07-01T00:00:00Z');

function reservation(over: Record<string, unknown> = {}) {
  return {
    id: 'res-1',
    book_id: null,
    organization_id: 'school-1',
    licence_id: null,
    copy_id: 'copy-1',
    status: 'active',
    expiry_date: future,
    student_id: 'stu-1',
    staff_id: null,
    ...over,
  };
}

function tx(row: unknown, book: unknown = null, count = 1) {
  return {
    library_reservations: {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count }),
    },
    library_books: { findFirst: jest.fn().mockResolvedValue(book) },
  };
}

const base = {
  reservationId: 'res-1',
  copy,
  tenantId: 'tenant-1',
  borrowerId: 'stu-1',
  borrowerType: 'student' as const,
  now,
};

describe('claimLoanReservation', () => {
  it('404s a missing reservation and one from another school', async () => {
    await expect(
      claimLoanReservation(tx(null) as never, base),
    ).rejects.toBeInstanceOf(NotFoundException);
    const other = tx(reservation({ organization_id: 'school-2' }));
    await expect(
      claimLoanReservation(other as never, base),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a licence seat, another copy, another title, a stale hold, another borrower and a lost close', async () => {
    await expect(
      claimLoanReservation(
        tx(reservation({ licence_id: 'lic-1' })) as never,
        base,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      claimLoanReservation(
        tx(reservation({ copy_id: 'copy-2' })) as never,
        base,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    const title = tx(reservation({ copy_id: null, book_id: 'book-1' }), {
      organization_id: 'school-1',
      title_id: 'other',
    });
    await expect(
      claimLoanReservation(title as never, base),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      claimLoanReservation(
        tx(reservation({ status: 'cancelled' })) as never,
        base,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      claimLoanReservation(
        tx(
          reservation({ expiry_date: new Date('2020-01-01T00:00:00Z') }),
        ) as never,
        base,
      ),
    ).rejects.toBeInstanceOf(DomainException);
    await expect(
      claimLoanReservation(
        tx(reservation({ student_id: 'other' })) as never,
        base,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    const staff = tx(reservation({ staff_id: 'staff-1' }));
    await expect(
      claimLoanReservation(staff as never, {
        ...base,
        borrowerType: 'staff',
        borrowerId: 'other',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      claimLoanReservation(tx(reservation(), null, 0) as never, base),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('fulfils a live copy reservation and a matching title reservation', async () => {
    const copyTx = tx(reservation());
    await claimLoanReservation(copyTx as never, base);
    expect(copyTx.library_reservations.updateMany).toHaveBeenCalledWith({
      where: { id: 'res-1', tenant_id: 'tenant-1', status: 'active' },
      data: { status: 'fulfilled', fulfilled_date: now, updated_at: now },
    });
    const titleTx = tx(reservation({ copy_id: null, book_id: 'book-1' }), {
      organization_id: 'school-1',
      title_id: 'title-1',
    });
    await expect(
      claimLoanReservation(titleTx as never, base),
    ).resolves.toBeUndefined();
  });
});
