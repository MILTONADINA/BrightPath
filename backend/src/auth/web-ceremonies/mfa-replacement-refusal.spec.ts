import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { BffSessionStore } from '../bff-session.store';
import {
  evaluateElevation,
  type ElevationRecord,
  type ElevationRequest,
} from '../web-credentials/session-elevation.policy';
import { BffMfaCustody } from './bff-mfa-custody.helper';
import { CeremonyBudgetStore } from './ceremony-budget.store';
import type { CeremonyContext } from './ceremony-context.helper';
import { DisabledWebCeremonyProvider } from './ceremony-provider.port';
import { GoTrueCeremonyProvider } from './gotrue-ceremony-provider.helper';
import { MfaBindingStore, type FactorBindingRow } from './mfa-binding.store';
import { MfaCeremony } from './mfa-ceremony.helper';

const NOW = 1_700_000_000_000;
const CTX: CeremonyContext = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  role: 'admin',
  sessionId: 'session-1',
  generation: 2,
  handleDigest: 'handle-1',
};
const OLD: FactorBindingRow = {
  id: 'old-1',
  userId: CTX.userId,
  providerFactorId: 'provider-old-1',
  status: 'ACTIVE',
  factorVersion: 3,
  enrolmentSessionId: CTX.sessionId,
  enrolmentGeneration: CTX.generation,
  enrolmentHandleDigest: CTX.handleDigest,
  enrolmentTenantId: CTX.tenantId,
  replacesBindingId: null,
  lastVerifiedStep: null,
  pendingExpiresAt: null,
};
const PENDING: FactorBindingRow = {
  ...OLD,
  id: 'pending-1',
  providerFactorId: 'provider-new-1',
  status: 'PENDING',
  replacesBindingId: OLD.id,
  pendingExpiresAt: new Date(NOW + 60_000),
};
const FRESH: ElevationRecord = {
  tenantId: CTX.tenantId,
  userId: CTX.userId,
  sessionId: CTX.sessionId,
  sessionGeneration: CTX.generation,
  purpose: 'FACTOR_CHANGE',
  factorId: OLD.providerFactorId,
  factorVersion: OLD.factorVersion,
  grantedAt: new Date(NOW - 1000),
  expiresAt: new Date(NOW + 60_000),
  revokedAt: null,
};

function fake<T>(ctor: { prototype: T }, members: object): T {
  return Object.assign(Object.create(ctor.prototype), members);
}

function build(record: ElevationRecord | null = FRESH) {
  const active = jest.fn().mockResolvedValue([OLD]);
  const find = jest
    .fn()
    .mockImplementation(async (userId, id) =>
      userId === CTX.userId && id === PENDING.id ? PENDING : null,
    );
  const createPending = jest.fn().mockResolvedValue(PENDING.id);
  const activate = jest.fn().mockResolvedValue(true);
  const abandon = jest.fn();
  const bindings = fake(MfaBindingStore, {
    active,
    find,
    createPending,
    activate,
    abandon,
  });
  const reserve = jest.fn();
  const budget = fake(CeremonyBudgetStore, { reserve });
  const decide = jest.fn(async (request: ElevationRequest, now: number) =>
    evaluateElevation(record, request, now),
  );
  const endAssuranceOnFactorChange = jest.fn();
  const elevations = { decide, endAssuranceOnFactorChange };
  const revokeAll = jest.fn();
  const sessions = fake(BffSessionStore, { revokeAll });
  const capture = jest.fn();
  const custody = fake(BffMfaCustody, { capture });
  const transport = jest.fn().mockRejectedValue(new Error('provider offline'));
  const provider = new GoTrueCeremonyProvider(
    'https://auth.example.test',
    'test-key-1',
    custody,
    { validateProviderAccessToken: jest.fn() },
    { serviceRoleKey: 'test-key-2' },
    transport,
  );
  const enroll = jest.spyOn(provider, 'enrollTotp');
  const assure = jest.spyOn(provider, 'assure');
  const remove = jest.spyOn(provider, 'removeFactor');
  const signals = { emit: jest.fn() };
  const deps = {
    bindings,
    budget,
    provider,
    elevations,
    sessions,
    signals,
    now: () => NOW,
  };
  return {
    svc: new MfaCeremony(deps),
    deps,
    active,
    find,
    createPending,
    activate,
    abandon,
    reserve,
    decide,
    endAssuranceOnFactorChange,
    revokeAll,
    capture,
    transport,
    enroll,
    assure,
    remove,
    signals,
    provider,
  };
}

async function refusal(
  work: Promise<unknown>,
  status: number,
  code: ErrorCode,
) {
  await expect(work).rejects.toBeInstanceOf(DomainException);
  await expect(work).rejects.toMatchObject({ status, code });
}

function untouched(t: ReturnType<typeof build>) {
  for (const effect of [
    t.createPending,
    t.activate,
    t.abandon,
    t.reserve,
    t.endAssuranceOnFactorChange,
    t.revokeAll,
    t.capture,
    t.transport,
    t.enroll,
    t.assure,
    t.remove,
    t.signals.emit,
  ])
    expect(effect).not.toHaveBeenCalled();
  expect(OLD.status).toBe('ACTIVE');
}

const stale: Array<[string, ElevationRecord | null]> = [
  ['missing', null],
  ['expired at the boundary', { ...FRESH, expiresAt: new Date(NOW) }],
  ['wrong purpose', { ...FRESH, purpose: 'ROLE_GRANT' }],
  ['other principal', { ...FRESH, userId: 'user-2' }],
  ['other tenant', { ...FRESH, tenantId: 'tenant-2' }],
  ['other session', { ...FRESH, sessionId: 'session-2' }],
  ['rotated generation', { ...FRESH, sessionGeneration: 1 }],
  ['old factor version', { ...FRESH, factorVersion: 2 }],
  ['other factor', { ...FRESH, factorId: 'provider-other-1' }],
  ['revoked', { ...FRESH, revokedAt: new Date(NOW - 1) }],
  ['not yet valid', { ...FRESH, grantedAt: new Date(NOW + 1) }],
];

describe('SEC-133 / INV-SEC-274 GoTrue replacement refusal', () => {
  it('confirms GoTrue inherits the unavailable removeFactor stub, without transport', async () => {
    const t = build();
    await refusal(
      t.provider.removeFactor(CTX.userId, OLD.providerFactorId, CTX),
      503,
      ErrorCode.AUTH_CEREMONY_UNAVAILABLE,
    );
    expect(t.transport).not.toHaveBeenCalled();
  });

  it('replace refuses a foreign reference before elevation or any provider call', async () => {
    const t = build();
    await refusal(
      t.svc.replace(CTX, 'foreign-1', 'intent-1'),
      409,
      ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING,
    );
    expect(t.active).toHaveBeenCalledWith(CTX.userId);
    expect(t.decide).not.toHaveBeenCalled();
    untouched(t);
  });

  it.each(['replace', 'verify'] as const)(
    '%s with fresh step-up returns 404, never 503, preserving the old factor even with an offline provider',
    async (method) => {
      const t = build();
      const work =
        method === 'replace'
          ? t.svc.replace(CTX, OLD.id, 'intent-1')
          : t.svc.verify(CTX, PENDING.id, '123456');
      await refusal(work, 404, ErrorCode.RELEASE_OPERATION_DISABLED);
      expect(t.decide).toHaveBeenCalledWith(
        {
          tenantId: CTX.tenantId,
          userId: CTX.userId,
          sessionId: CTX.sessionId,
          sessionGeneration: CTX.generation,
          purpose: 'FACTOR_CHANGE',
          currentFactor: {
            id: OLD.providerFactorId,
            version: OLD.factorVersion,
          },
        },
        NOW,
      );
      untouched(t);
    },
  );

  describe.each(['replace', 'verify'] as const)('%s step-up', (method) => {
    it.each(stale)(
      'refuses %s proof before provider capability disclosure',
      async (_name, proof) => {
        const t = build(proof);
        const work =
          method === 'replace'
            ? t.svc.replace(CTX, OLD.id, 'intent-1')
            : t.svc.verify(CTX, PENDING.id, '123456');
        await refusal(work, 403, ErrorCode.AUTH_ELEVATION_REQUIRED);
        untouched(t);
      },
    );
  });

  it('verify refuses a foreign pending binding before elevation or provider calls', async () => {
    const t = build();
    await refusal(
      t.svc.verify({ ...CTX, userId: 'user-2' }, PENDING.id, '123456'),
      409,
      ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING,
    );
    expect(t.find).toHaveBeenCalledWith('user-2', PENDING.id);
    expect(t.decide).not.toHaveBeenCalled();
    untouched(t);
  });

  it('verify refuses a pending replacement whose old factor is no longer owned and active', async () => {
    const t = build();
    t.active.mockResolvedValue([]);
    await refusal(
      t.svc.verify(CTX, PENDING.id, '123456'),
      409,
      ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING,
    );
    expect(t.decide).not.toHaveBeenCalled();
    untouched(t);
  });

  it.each([
    { tenantId: 'tenant-2' },
    { tenantId: null },
    { sessionId: 'session-2' },
    { generation: 3 },
    { handleDigest: 'handle-2' },
  ])(
    'verify rejects swapped enrolment custody %o before the disabled refusal',
    async (swap) => {
      const t = build();
      await refusal(
        t.svc.verify({ ...CTX, ...swap }, PENDING.id, '123456'),
        403,
        ErrorCode.AUTH_MFA_BINDING_MISMATCH,
      );
      expect(t.abandon).toHaveBeenCalledWith(CTX.userId, PENDING.id);
      expect(t.decide).not.toHaveBeenCalled();
      expect(t.assure).not.toHaveBeenCalled();
      expect(t.activate).not.toHaveBeenCalled();
      expect(t.remove).not.toHaveBeenCalled();
      expect(t.transport).not.toHaveBeenCalled();
      expect(OLD.status).toBe('ACTIVE');
    },
  );

  it('a non-assurance provider failure after replacement enrolment keeps the old factor', async () => {
    const t = build();
    const provider = new DisabledWebCeremonyProvider();
    const enroll = jest.spyOn(provider, 'enrollTotp').mockResolvedValue({
      factorId: PENDING.providerFactorId,
      otpauthUri: 'otpauth://totp/test',
    });
    const verify = jest
      .spyOn(provider, 'verifyTotp')
      .mockRejectedValue(new Error('provider offline'));
    const remove = jest.spyOn(provider, 'removeFactor');
    const fail = jest.fn();
    const budget = fake(CeremonyBudgetStore, {
      reserve: jest.fn().mockResolvedValue('reservation-1'),
      fail,
    });
    const svc = new MfaCeremony({ ...t.deps, provider, budget });
    await expect(svc.replace(CTX, OLD.id, 'intent-1')).resolves.toMatchObject({
      factorRef: PENDING.id,
    });
    await refusal(
      svc.verify(CTX, PENDING.id, '123456'),
      401,
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(enroll).toHaveBeenCalledTimes(1);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(fail).toHaveBeenCalledWith('reservation-1');
    expect(t.activate).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(t.revokeAll).not.toHaveBeenCalled();
    expect(OLD.status).toBe('ACTIVE');
  });
});
