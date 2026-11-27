jest.mock('../tenancy-lifecycle/quota-reservation-reconcile.helper', () => ({
  staffSeatIntent: (id: string) => `intent:${id}`,
  staffSeatOutcomeProof: jest.fn(),
}));
jest.mock('../common/provisioning-saga.helper', () => ({
  compensateBackendProvisioningSaga: jest.fn(),
}));

import { DomainException } from '../common/errors/domain.exception';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { staffSeatOutcomeProof } from '../tenancy-lifecycle/quota-reservation-reconcile.helper';
import { compensateBackendProvisioningSaga } from '../common/provisioning-saga.helper';
import { StaffSeatReservation } from './staff-seat-reservation.helper';

const proof = staffSeatOutcomeProof as jest.Mock;
const compensate = compensateBackendProvisioningSaga as jest.Mock;

describe('StaffSeatReservation (feature 36 FR-002)', () => {
  const prisma = {} as any;
  let reservations: { reserve: jest.Mock; recordOutcome: jest.Mock };
  let seats: StaffSeatReservation;

  beforeEach(() => {
    jest.clearAllMocks();
    reservations = { reserve: jest.fn(), recordOutcome: jest.fn() };
    seats = new StaffSeatReservation(prisma, reservations as any);
  });

  it('holds one staff seat keyed by the saga intent', async () => {
    reservations.reserve.mockResolvedValue({ id: 'r1', state: 'held' });
    await expect(seats.holdBeforeInvite('t1', 'saga-1')).resolves.toBe('r1');
    const [tenant, key, qty, intent] = reservations.reserve.mock.calls[0];
    expect([tenant, key, qty, intent]).toEqual([
      't1',
      QuotaCounterKey.MAX_STAFF,
      1,
      'intent:saga-1',
    ]);
  });

  it('refuses a reservation that is already settled', async () => {
    reservations.reserve.mockResolvedValue({ id: 'r1', state: 'committed' });
    await expect(seats.holdBeforeInvite('t1', 's')).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('holdOrCloseSaga returns the hold on success without compensation', async () => {
    reservations.reserve.mockResolvedValue({ id: 'r1', state: 'held' });
    await expect(seats.holdOrCloseSaga('t1', { id: 's' } as any)).resolves.toBe(
      'r1',
    );
    expect(compensate).not.toHaveBeenCalled();
  });

  it('holdOrCloseSaga closes the saga with a no-op rollback and rethrows a denial', async () => {
    const denial = new Error('seat limit');
    reservations.reserve.mockRejectedValue(denial);
    compensate.mockImplementation(async (_p, _s, rollback) => rollback());
    await expect(seats.holdOrCloseSaga('t1', { id: 's' } as any)).rejects.toBe(
      denial,
    );
    expect(compensate).toHaveBeenCalledWith(
      prisma,
      { id: 's' },
      expect.any(Function),
    );
  });

  it('guardEffect returns the effect result', async () => {
    await expect(
      seats.guardEffect('t1', 'r1', 's', async () => 42),
    ).resolves.toBe(42);
    expect(proof).not.toHaveBeenCalled();
  });

  it('guardEffect settles and rethrows the original error even if settling fails', async () => {
    const err = new Error('invite failed');
    proof.mockRejectedValue(new Error('db down'));
    await expect(
      seats.guardEffect('t1', 'r1', 's', async () => {
        throw err;
      }),
    ).rejects.toBe(err);
    expect(proof).toHaveBeenCalledWith(prisma, 't1', 's');
  });

  it('keeps the hold on an indeterminate outcome', async () => {
    proof.mockResolvedValue({ kind: 'indeterminate' });
    await expect(seats.settleAfterFailure('t1', 'r1', 's')).resolves.toBe(
      'held',
    );
    expect(reservations.recordOutcome).not.toHaveBeenCalled();
  });

  it.each([
    [{ state: 'released' }, 'released'],
    [{ state: 'committed' }, 'committed'],
    [{ state: 'held' }, 'held'],
    [null, 'held'],
  ])('maps recorded outcome %p to %s', async (settled, expected) => {
    const p = { kind: 'not_effected', proof_ref: 'x' };
    proof.mockResolvedValue(p);
    reservations.recordOutcome.mockResolvedValue(settled);
    await expect(seats.settleAfterFailure('t1', 'r1', 's')).resolves.toBe(
      expected,
    );
    expect(reservations.recordOutcome).toHaveBeenCalledWith('t1', 'r1', p);
  });
});
