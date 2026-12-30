jest.mock('./mfa-elevation.helper', () => ({
  recordSessionElevation: jest.fn().mockResolvedValue(true),
  revokeSubjectElevations: jest.fn().mockResolvedValue(undefined),
}));

import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { MfaCeremonyService } from './mfa-ceremony.service';

const ok = <T>(value: T) => ({ kind: 'ok' as const, value });
const rejected = { kind: 'rejected' as const };
const unavailable = { kind: 'unavailable' as const };
const totp = (factorId: string, verified: boolean, extra: object = {}) => ({
  factorId,
  type: 'totp',
  verified,
  ...extra,
});

function setup() {
  const tx = { $queryRaw: jest.fn().mockResolvedValue([]) };
  const prisma = {
    $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
  };
  const store = { event: jest.fn().mockResolvedValue(undefined) };
  const provider = {
    enrolTotp: jest.fn(),
    listFactors: jest.fn(),
    verifyTotp: jest.fn(),
    removeFactor: jest.fn(),
    revokeAllSessions: jest.fn().mockResolvedValue(ok(undefined)),
  };
  return {
    prisma,
    store,
    provider,
    svc: new MfaCeremonyService(
      prisma as never,
      store as never,
      provider as never,
    ),
  };
}

const code = (e: unknown) => (e as DomainException).getResponse();

describe('MfaCeremonyService provider failures', () => {
  it('refuses enrolment the provider rejects and records no start event', async () => {
    const { provider, store, svc } = setup();
    provider.listFactors.mockResolvedValue(ok([]));
    provider.enrolTotp.mockResolvedValue(rejected);
    const err = await svc.enrol('u-1', 'totp', 'phone').catch((e) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect(JSON.stringify(code(err))).toContain(
      ErrorCode.AUTH_CEREMONY_REFUSED,
    );
    expect(store.event).not.toHaveBeenCalled();
  });

  it('answers unavailable when the factor list cannot be read, rejected or not', async () => {
    const { provider, svc } = setup();
    provider.listFactors
      .mockResolvedValueOnce(rejected)
      .mockResolvedValueOnce(unavailable);
    await expect(svc.listFactors('u-1')).rejects.toBeTruthy();
    await expect(svc.remove('u-1', 'f')).rejects.toBeTruthy();
    expect(provider.removeFactor).not.toHaveBeenCalled();
  });

  it('lists only TOTP factors with a bounded defensive friendly name', async () => {
    const { provider, svc } = setup();
    provider.listFactors.mockResolvedValue(
      ok([
        totp('a', true, { friendlyName: 'x'.repeat(80) }),
        totp('b', false, { friendlyName: '' }),
        { factorId: 'c', type: 'sms', verified: true },
      ]),
    );
    const out = await svc.listFactors('u-1');
    expect(out.factors).toEqual([
      { factor_id: 'a', friendly_name: 'x'.repeat(64), verified: true },
      { factor_id: 'b', friendly_name: null, verified: false },
    ]);
  });

  it('refuses removal the provider rejects before fencing any session', async () => {
    const { provider, prisma, svc } = setup();
    provider.listFactors.mockResolvedValue(
      ok([totp('a', true), totp('b', true)]),
    );
    provider.removeFactor.mockResolvedValue(rejected);
    const err = await svc.remove('u-1', 'a').catch((e) => e);
    expect(JSON.stringify(code(err))).toContain(
      ErrorCode.AUTH_CEREMONY_REFUSED,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records a pending provider revocation after a fenced removal', async () => {
    const { provider, store, svc } = setup();
    provider.listFactors.mockResolvedValue(
      ok([totp('a', true), totp('b', true)]),
    );
    provider.removeFactor.mockResolvedValue(ok(undefined));
    provider.revokeAllSessions.mockResolvedValue(unavailable);
    await expect(svc.remove('u-1', 'a')).resolves.toEqual({
      status: 'removed',
      reauthentication_required: true,
    });
    expect(store.event).toHaveBeenLastCalledWith({
      ceremonyId: null,
      subjectUserId: 'u-1',
      kind: 'mfa.removed.provider_revocation_pending',
    });
  });
});
