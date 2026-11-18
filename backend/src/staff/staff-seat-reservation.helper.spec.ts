import { ErrorCode } from '../common/errors/error-codes';
import { StaffSeatReservation } from './staff-seat-reservation.helper';

jest.mock('../common/provisioning-saga.helper', () => ({
  compensateBackendProvisioningSaga: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../tenancy-lifecycle/quota-reservation-reconcile.helper', () => ({
  staffSeatIntent: jest.fn((id: string) => `intent:${id}`),
  staffSeatOutcomeProof: jest.fn(),
}));
import { compensateBackendProvisioningSaga } from '../common/provisioning-saga.helper';
import { staffSeatOutcomeProof } from '../tenancy-lifecycle/quota-reservation-reconcile.helper';

function setup() {
  const reservations = { reserve: jest.fn(), recordOutcome: jest.fn() };
  const prisma = {};
  return {
    reservations,
    prisma,
    svc: new StaffSeatReservation(prisma as never, reservations as never),
  };
}

beforeEach(() => {
  (compensateBackendProvisioningSaga as jest.Mock).mockClear();
  (staffSeatOutcomeProof as jest.Mock).mockReset();
});

describe('holdBeforeInvite', () => {
  it('reserves exactly one staff seat under the saga intent', async () => {
    const { reservations, svc } = setup();
    reservations.reserve.mockResolvedValue({ id: 'r1', state: 'held' });
    await expect(svc.holdBeforeInvite('t1', 's1')).resolves.toBe('r1');
    const args = reservations.reserve.mock.calls[0];
    expect(args.slice(0, 4)).toEqual(['t1', expect.anything(), 1, 'intent:s1']);
  });

  it('refuses to reuse a hold that is already settled', async () => {
    const { reservations, svc } = setup();
    reservations.reserve.mockResolvedValue({ id: 'r1', state: 'released' });
    await expect(svc.holdBeforeInvite('t1', 's1')).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_INTENT_CONFLICT,
    });
  });
});

describe('holdOrCloseSaga', () => {
  it('returns the reservation id without touching the saga', async () => {
    const { reservations, svc } = setup();
    reservations.reserve.mockResolvedValue({ id: 'r1', state: 'held' });
    await expect(
      svc.holdOrCloseSaga('t1', { id: 's1' } as never),
    ).resolves.toBe('r1');
    expect(compensateBackendProvisioningSaga).not.toHaveBeenCalled();
  });

  it('closes the saga with a no-op compensation on denial and rethrows', async () => {
    const { reservations, prisma, svc } = setup();
    const denial = new Error('seat limit');
    reservations.reserve.mockRejectedValue(denial);
    await expect(svc.holdOrCloseSaga('t1', { id: 's1' } as never)).rejects.toBe(
      denial,
    );
    const call = (compensateBackendProvisioningSaga as jest.Mock).mock.calls[0];
    expect(call[0]).toBe(prisma);
    expect(call[1]).toEqual({ id: 's1' });
    await expect(call[2]()).resolves.toBeUndefined();
  });
});

describe('settleAfterFailure', () => {
  it('keeps the hold on an indeterminate proof without recording an outcome', async () => {
    const { reservations, svc } = setup();
    (staffSeatOutcomeProof as jest.Mock).mockResolvedValue({
      kind: 'indeterminate',
    });
    await expect(svc.settleAfterFailure('t1', 'r1', 's1')).resolves.toBe(
      'held',
    );
    expect(reservations.recordOutcome).not.toHaveBeenCalled();
  });

  it.each([
    ['released', 'released'],
    ['committed', 'committed'],
    ['held', 'held'],
  ])('maps a %s settlement to %s', async (state, expected) => {
    const { reservations, svc } = setup();
    const proof = { kind: 'not_happened' };
    (staffSeatOutcomeProof as jest.Mock).mockResolvedValue(proof);
    reservations.recordOutcome.mockResolvedValue({ state });
    await expect(svc.settleAfterFailure('t1', 'r1', 's1')).resolves.toBe(
      expected,
    );
    expect(reservations.recordOutcome).toHaveBeenCalledWith('t1', 'r1', proof);
  });

  it('holds when nothing was settled', async () => {
    const { reservations, svc } = setup();
    (staffSeatOutcomeProof as jest.Mock).mockResolvedValue({
      kind: 'not_happened',
    });
    reservations.recordOutcome.mockResolvedValue(null);
    await expect(svc.settleAfterFailure('t1', 'r1', 's1')).resolves.toBe(
      'held',
    );
  });
});

describe('guardEffect and settleQuietly', () => {
  it('returns the effect result and settles nothing on success', async () => {
    const { svc } = setup();
    await expect(
      svc.guardEffect('t1', 'r1', 's1', async () => 42),
    ).resolves.toBe(42);
    expect(staffSeatOutcomeProof).not.toHaveBeenCalled();
  });

  it('settles from proof on failure, then rethrows the original error', async () => {
    const { reservations, svc } = setup();
    (staffSeatOutcomeProof as jest.Mock).mockResolvedValue({
      kind: 'not_happened',
    });
    reservations.recordOutcome.mockResolvedValue({ state: 'released' });
    const failure = new Error('invite failed');
    await expect(
      svc.guardEffect('t1', 'r1', 's1', async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    expect(reservations.recordOutcome).toHaveBeenCalledTimes(1);
  });

  it('never masks the caller error when settlement itself fails', async () => {
    const { svc } = setup();
    (staffSeatOutcomeProof as jest.Mock).mockRejectedValue(new Error('db'));
    const failure = new Error('invite failed');
    await expect(
      svc.guardEffect('t1', 'r1', 's1', async () => {
        throw failure;
      }),
    ).rejects.toBe(failure);
    await expect(svc.settleQuietly('t1', 'r1', 's1')).resolves.toBeUndefined();
  });
});
