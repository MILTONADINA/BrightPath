import type { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { BffSessionStore } from '../bff-session.store';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import { CeremonyBudgetStore } from './ceremony-budget.store';
import type { CeremonyContext } from './ceremony-context.helper';
import { MfaCeremony } from './mfa-ceremony.helper';
import { MfaBindingStore, type FactorBindingRow } from './mfa-binding.store';

const NOW = 1_700_000_000_000;
const ctx = (over: Partial<CeremonyContext> = {}): CeremonyContext => ({
  userId: 'u1',
  tenantId: 't1',
  role: 'admin',
  sessionId: 's1',
  generation: 2,
  handleDigest: 'h1',
  ...over,
});
const row = (over: Partial<FactorBindingRow> = {}): FactorBindingRow => ({
  id: 'b1',
  userId: 'u1',
  providerFactorId: 'pf1',
  status: 'PENDING',
  factorVersion: 1,
  enrolmentSessionId: 's1',
  enrolmentGeneration: 2,
  enrolmentHandleDigest: 'h1',
  enrolmentTenantId: 't1',
  replacesBindingId: null,
  lastVerifiedStep: null,
  pendingExpiresAt: new Date(NOW + 1000),
  ...over,
});

/** Typed fake: a real class prototype carries the type, members are jest mocks. */
function fake<T>(ctor: { prototype: T }, members: object): T {
  return Object.assign(Object.create(ctor.prototype), members);
}

function build(overrides: { assure?: boolean } = {}) {
  const bindings = fake(MfaBindingStore, {
    active: jest.fn().mockResolvedValue([]),
    find: jest.fn().mockResolvedValue(row()),
    createPending: jest.fn().mockResolvedValue('ref-1'),
    abandon: jest.fn().mockResolvedValue(undefined),
    activate: jest.fn().mockResolvedValue(true),
    recordStep: jest.fn().mockResolvedValue(undefined),
  });
  const budget = fake(CeremonyBudgetStore, {
    reserve: jest.fn().mockResolvedValue('resv'),
    fail: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
  });
  const assure = jest.fn().mockResolvedValue(true);
  const provider = {
    enrollTotp: jest
      .fn()
      .mockResolvedValue({ factorId: 'pf-new', otpauthUri: 'otpauth://x' }),
    verifyTotp: jest.fn().mockResolvedValue(true),
    removeFactor: jest.fn().mockResolvedValue(undefined),
    ...(overrides.assure ? { assure } : {}),
  };
  const elevations = fake(SessionElevationStore, {
    decide: jest.fn().mockResolvedValue({ elevated: true }),
    endAssuranceOnFactorChange: jest.fn().mockResolvedValue(undefined),
  });
  const sessions = fake(BffSessionStore, {
    revokeAll: jest.fn().mockResolvedValue(undefined),
  });
  const signals = { emit: jest.fn() };
  const svc = new MfaCeremony({
    bindings,
    budget,
    provider,
    elevations,
    sessions,
    signals,
    now: () => NOW,
  });
  return {
    svc,
    bindings,
    budget,
    provider,
    assure,
    elevations,
    sessions,
    signals,
  };
}

async function codeOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    return (error as DomainException).code;
  }
  throw new Error('expected the call to reject');
}

describe('MfaCeremony provider-assurance adapters', () => {
  it.each([
    { enrolmentSessionId: null },
    { enrolmentGeneration: null },
    { enrolmentHandleDigest: null },
  ])(
    'refuses pending enrolment without browser custody: %o',
    async (missing) => {
      const t = build({ assure: true });
      t.bindings.find.mockResolvedValue(row(missing));
      await expect(codeOf(t.svc.verify(ctx(), 'b1', '123456'))).resolves.toBe(
        ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING,
      );
      expect(t.budget.reserve).not.toHaveBeenCalled();
      expect(t.assure).not.toHaveBeenCalled();
    },
  );

  describe('INV-SEC-274 replacement with the provider owning assurance', () => {
    const own = () => [row({ id: 'a1', status: 'ACTIVE' })];

    it("refuses another account's factor reference with 409 before any step-up or provider work", async () => {
      const t = build({ assure: true });
      t.bindings.active.mockResolvedValue(own());

      await expect(
        codeOf(t.svc.replace(ctx(), 'foreign-ref', 'i')),
      ).resolves.toBe(ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING);
      expect(t.bindings.active).toHaveBeenCalledWith('u1');
      expect(t.elevations.decide).not.toHaveBeenCalled();
      expect(t.provider.enrollTotp).not.toHaveBeenCalled();
    });

    it('refuses an owned factor without FACTOR_CHANGE step-up with 403', async () => {
      const t = build({ assure: true });
      t.bindings.active.mockResolvedValue(own());
      t.elevations.decide.mockResolvedValue({ elevated: false });

      await expect(codeOf(t.svc.replace(ctx(), 'a1', 'i'))).resolves.toBe(
        ErrorCode.AUTH_ELEVATION_REQUIRED,
      );
      expect(t.elevations.decide).toHaveBeenCalledWith(
        expect.objectContaining({ purpose: 'FACTOR_CHANGE' }),
        NOW,
      );
      expect(t.provider.enrollTotp).not.toHaveBeenCalled();
    });

    it('with step-up answers the registered disabled refusal (404), never a 5xx, and starts nothing', async () => {
      const t = build({ assure: true });
      t.bindings.active.mockResolvedValue(own());

      await expect(codeOf(t.svc.replace(ctx(), 'a1', 'i'))).resolves.toBe(
        ErrorCode.RELEASE_OPERATION_DISABLED,
      );
      expect(t.provider.enrollTotp).not.toHaveBeenCalled();
      expect(t.bindings.createPending).not.toHaveBeenCalled();
    });
  });

  it('verifies a first factor through provider assurance, activating inside the proof', async () => {
    const t = build({ assure: true });
    const tx = Object.create(null);
    t.assure.mockImplementation(async (_c, _f, _code, _pw, consume) => {
      await consume?.(tx);
      return true;
    });

    await expect(t.svc.verify(ctx(), 'b1', '123456')).resolves.toEqual({
      status: 'ACTIVATED',
      sessionsRevoked: false,
    });
    expect(t.bindings.activate).toHaveBeenCalledWith(
      row(),
      expect.any(Number),
      NOW,
      tx,
    );
  });

  it('refuses to verify a replacement binding when the provider owns assurance (disabled, never 5xx)', async () => {
    const t = build({ assure: true });
    t.bindings.find.mockResolvedValue(row({ replacesBindingId: 'old' }));
    t.bindings.active.mockResolvedValue([row({ id: 'old', status: 'ACTIVE' })]);

    await expect(codeOf(t.svc.verify(ctx(), 'b1', '123456'))).resolves.toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(t.budget.reserve).not.toHaveBeenCalled();
  });

  it('lists the active factors by reference', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([
      row({ id: 'a1', status: 'ACTIVE' }),
      row({ id: 'a2', status: 'ACTIVE' }),
    ]);

    await expect(t.svc.factors(ctx())).resolves.toEqual([
      { factor_ref: 'a1' },
      { factor_ref: 'a2' },
    ]);
  });

  it('refuses a challenge for a factor the subject does not hold', async () => {
    const t = build({ assure: true });
    t.bindings.active.mockResolvedValue([row({ id: 'a1', status: 'ACTIVE' })]);

    await expect(
      codeOf(t.svc.challenge(ctx(), 'other', '123456')),
    ).resolves.toBe(ErrorCode.AUTH_MFA_VERIFICATION_FAILED);
    expect(t.assure).not.toHaveBeenCalled();
    expect(t.budget.reserve).not.toHaveBeenCalled();
  });

  it('refuses a challenge when the provider cannot assure the factor', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([row({ id: 'a1', status: 'ACTIVE' })]);

    await expect(codeOf(t.svc.challenge(ctx(), 'a1', '123456'))).resolves.toBe(
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(t.budget.reserve).not.toHaveBeenCalled();
  });

  it('assures the factor, records the TOTP step inside the proof and releases the budget', async () => {
    const t = build({ assure: true });
    const active = row({
      id: 'a1',
      status: 'ACTIVE',
      providerFactorId: 'pf-a1',
    });
    t.bindings.active.mockResolvedValue([active]);
    const tx = Object.create(null);
    t.assure.mockImplementation(async (_c, _f, _code, _pw, consume) => {
      await consume?.(tx);
      return true;
    });

    await expect(
      t.svc.challenge(ctx(), 'a1', '123456'),
    ).resolves.toBeUndefined();

    expect(t.assure).toHaveBeenCalledWith(
      ctx(),
      'pf-a1',
      '123456',
      undefined,
      expect.any(Function),
    );
    expect(t.bindings.recordStep).toHaveBeenCalledWith(
      active,
      expect.any(Number),
      tx,
    );
    expect(t.budget.release).toHaveBeenCalledWith('resv');
    expect(t.budget.fail).not.toHaveBeenCalled();
  });

  it('charges the budget and refuses a wrong challenge code', async () => {
    const t = build({ assure: true });
    t.bindings.active.mockResolvedValue([row({ id: 'a1', status: 'ACTIVE' })]);
    t.assure.mockResolvedValue(false);

    await expect(codeOf(t.svc.challenge(ctx(), 'a1', '000000'))).resolves.toBe(
      ErrorCode.AUTH_MFA_VERIFICATION_FAILED,
    );
    expect(t.budget.fail).toHaveBeenCalledWith('resv');
    expect(t.budget.release).not.toHaveBeenCalled();
  });
});
