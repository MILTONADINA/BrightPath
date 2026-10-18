import { NotFoundException } from '@nestjs/common';
import type { LibraryCtx, LibraryTx } from './library.helper';
import {
  releaseReservation,
  reservationOrganizationId,
  viewLibraryReservation,
} from './library-reservation-cancel.helper';

const SCHOOL = '33333333-3333-4333-8333-333333333333';

/** A reservation with no school (legacy hold) fails closed, never as a null `::uuid`. */
describe('library reservation school id', () => {
  const row = (organization_id: string | null) => ({
    id: 'r1',
    organization_id,
    target_kind: 'COPY',
    target_id: 'c1',
    student_id: 's1',
    staff_id: null,
    expiry_date: new Date('2026-01-01T00:00:00.000Z'),
    status: 'active',
  });

  it('returns the school of a school-bound reservation', () => {
    expect(reservationOrganizationId({ organization_id: SCHOOL })).toBe(SCHOOL);
    expect(viewLibraryReservation(row(SCHOOL)).organization_id).toBe(SCHOOL);
  });

  it('refuses a reservation with no school', () => {
    expect(() => reservationOrganizationId({ organization_id: null })).toThrow(
      NotFoundException,
    );
    expect(() => viewLibraryReservation(row(null))).toThrow(NotFoundException);
  });

  it('release refuses it before touching the database', async () => {
    const updateMany = jest.fn();
    const tx: LibraryTx = Object.create(null);
    Object.defineProperty(tx, 'library_reservations', {
      value: { updateMany },
    });
    const ctx: LibraryCtx = {
      actor: { tenantId: 't', userId: 'u' },
      organizationId: SCHOOL,
      intentId: 'i',
    };
    await expect(
      releaseReservation(tx, ctx, row(null), 'cancelled'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(updateMany).not.toHaveBeenCalled();
  });
});
