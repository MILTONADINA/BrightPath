import { MfaCeremony, type MfaCeremonyDeps } from './mfa-ceremony.helper';
import {
  elevationRequired,
  mfaBindingMismatch,
  mfaFactorLimit,
  mfaFactorNotPending,
  mfaVerificationFailed,
} from './ceremony-errors.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import type { FactorBindingRow } from './mfa-binding.store';
import { CEREMONY_SIGNALS } from './ceremony-signals.helper';

const NOW = 1_700_000_000_000;
const ctx: CeremonyContext = {
  userId: 'u-1',
  tenantId: 't-1',
  role: 'teacher',
  sessionId: 's-1',
  generation: 3,
  handleDigest: 'hd',
};

const factor = (over: Partial<FactorBindingRow> = {}): FactorBindingRow => ({
  id: 'f-1',
  userId: 'u-1',
  providerFactorId: 'pf-1',
  status: 'ACTIVE',
  factorVersion: 1,
  enrolmentSessionId: 's-1',
  enrolmentGeneration: 3,
  enrolmentHandleDigest: 'hd',
  enrolmentTenantId: 't-1',
  replacesBindingId: null,
  lastVerifiedStep: null,
  pendingExpiresAt: new Date(NOW + 1000),
  ...over,
});

function setup() {
  const deps = {
    bindings: {
      active: jest.fn().mockResolvedValue([]),
      find: jest.fn(),
      createPending: jest.fn().mockResolvedValue('ref-1'),
      abandon: jest.fn().mockResolvedValue(undefined),
      activate: jest.fn().mockResolvedValue(true),
    },
    budget: {
      reserve: jest.fn().mockResolvedValue('res-1'),
      fail: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
    },
    provider: {
      enrollTotp: jest.fn().mockResolvedValue({ factorId: 'pf-new', otpauthUri: 'otpauth://x' }),
      verifyTotp: jest.fn().mockResolvedValue(true),
      removeFactor: jest.fn().mockResolvedValue(undefined),
    },
    elevations: {
      decide: jest.fn().mockResolvedValue({ elevated: true }),
      endAssuranceOnFactorChange: jest.fn().mockResolvedValue(undefined),
    },
    sessions: { revokeAll: jest.fn().mockResolvedValue(undefined) },
    signals: { emit: jest.fn() },
    now: () => NOW,
  };
  return { deps, mfa: new MfaCeremony(deps as unknown as MfaCeremonyDeps) };
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { code: string }).code;
  }
  throw new Error('expected rejection');
};

describe('MfaCeremony', () => {
  it('defaults the clock to Date.now', () => {
    const { deps } = setup();
    const m = new MfaCeremony({ ...(deps as unknown as MfaCeremonyDeps), now: undefined });
    expect(m).toBeInstanceOf(MfaCeremony);
  });

  describe('enroll', () => {
    it('enrols the first factor without elevation', async () => {
      const { deps, mfa } = setup();
      const out = await mfa.enroll(ctx, 'i-1');
      expect(out).toEqual({
        factorRef: 'ref-1',
        otpauthUri: 'otpauth://x',
        expiresAt: new Date(NOW + 900_000),
      });
      expect(deps.elevations.decide).not.toHaveBeenCalled();
      expect(deps.bindings.createPending).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'u-1', tenantId: 't-1', replacesBindingId: null }),
      );
    });

    it('refuses beyond the active factor ceiling', async () => {
      const { deps, mfa } = setup();
      deps.bindings.active.mockResolvedValue([factor(), factor({ id: 'f-2' })]);
      expect(await code(mfa.enroll(ctx, 'i'))).toBe(mfaFactorLimit().code);
    });

    it('requires FACTOR_CHANGE elevation for a second factor', async () => {
      const { deps, mfa } = setup();
      deps.bindings.active.mockResolvedValue([factor()]);
      deps.elevations.decide.mockResolvedValue({ elevated: false });
      expect(await code(mfa.enroll(ctx, 'i'))).toBe(elevationRequired().code);
      expect(deps.elevations.decide.mock.calls[0][0]).toMatchObject({
        tenantId: 't-1',
        purpose: 'FACTOR_CHANGE',
        currentFactor: { id: 'pf-1', version: 1 },
      });
    });

    it('denies identity-scope sessions any second factor', async () => {
      const { deps, mfa } = setup();
      deps.bindings.active.mockResolvedValue([factor()]);
      expect(await code(mfa.enroll({ ...ctx, tenantId: null }, 'i'))).toBe(elevationRequired().code);
      expect(deps.elevations.decide).not.toHaveBeenCalled();
    });

    it('adds a second factor when elevated', async () => {
      const { deps, mfa } = setup();
      deps.bindings.active.mockResolvedValue([factor()]);
      await expect(mfa.enroll(ctx, 'i')).resolves.toMatchObject({ factorRef: 'ref-1' });
    });

    it('rejects a replayed intent', async () => {
      const { deps, mfa } = setup();
      deps.bindings.createPending.mockResolvedValue(null);
      expect(await code(mfa.enroll(ctx, 'i'))).toBe(mfaFactorNotPending().code);
    });
  });

  describe('replace', () => {
    it('rejects an unknown factor', async () => {
      const { mfa } = setup();
      expect(await code(mfa.replace(ctx, 'nope', 'i'))).toBe(mfaFactorNotPending().code);
    });

    it('requires elevation', async () => {
      const { deps, mfa } = setup();
      deps.bindings.active.mockResolvedValue([factor()]);
      deps.elevations.decide.mockResolvedValue({ elevated: false });
      expect(await code(mfa.replace(ctx, 'f-1', 'i'))).toBe(elevationRequired().code);
    });

    it('begins a replacement bound to the target', async () => {
      const { deps, mfa } = setup();
      deps.bindings.active.mockResolvedValue([factor()]);
      await mfa.replace(ctx, 'f-1', 'i');
      expect(deps.bindings.createPending.mock.calls[0][0].replacesBindingId).toBe('f-1');
    });
  });

  describe('verify', () => {
    it('rejects a missing or non-pending binding', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValueOnce(null);
      expect(await code(mfa.verify(ctx, 'r', '1'))).toBe(mfaFactorNotPending().code);
      deps.bindings.find.mockResolvedValueOnce(factor({ status: 'ACTIVE' }));
      expect(await code(mfa.verify(ctx, 'r', '1'))).toBe(mfaFactorNotPending().code);
    });

    it('abandons and signals on a swapped session', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValue(factor({ status: 'PENDING', enrolmentTenantId: null }));
      expect(await code(mfa.verify(ctx, 'f-1', '1'))).toBe(mfaBindingMismatch().code);
      expect(deps.bindings.abandon).toHaveBeenCalledWith('u-1', 'f-1');
      expect(deps.signals.emit).toHaveBeenCalledWith(
        expect.objectContaining({ signal: CEREMONY_SIGNALS.CEREMONY_DENIED, reason: 'TENANT_SWAPPED' }),
      );
      expect(deps.budget.reserve).not.toHaveBeenCalled();
    });

    it('binds an identity-scope session (null tenant) consistently', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValue(factor({ status: 'PENDING', enrolmentTenantId: null }));
      await expect(mfa.verify({ ...ctx, tenantId: null }, 'f-1', '1')).resolves.toEqual({
        status: 'ACTIVATED',
        sessionsRevoked: false,
      });
    });

    it('activates a first factor and releases the budget', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValue(factor({ status: 'PENDING' }));
      await expect(mfa.verify(ctx, 'f-1', '123456')).resolves.toEqual({
        status: 'ACTIVATED',
        sessionsRevoked: false,
      });
      expect(deps.budget.reserve).toHaveBeenCalledWith('u-1', 'MFA_ENROLL', NOW);
      expect(deps.budget.release).toHaveBeenCalledWith('res-1');
      expect(deps.signals.emit.mock.calls[0][0].signal).toBe(CEREMONY_SIGNALS.MFA_ENROLLED);
    });

    it('spends budget on a wrong code', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValue(factor({ status: 'PENDING' }));
      deps.provider.verifyTotp.mockResolvedValue(false);
      expect(await code(mfa.verify(ctx, 'f-1', '0'))).toBe(mfaVerificationFailed().code);
      expect(deps.budget.fail).toHaveBeenCalledWith('res-1');
      expect(deps.bindings.activate).not.toHaveBeenCalled();
    });

    it('treats a provider error as a failed verification', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValue(factor({ status: 'PENDING' }));
      deps.provider.verifyTotp.mockRejectedValue(new Error('down'));
      expect(await code(mfa.verify(ctx, 'f-1', '0'))).toBe(mfaVerificationFailed().code);
    });

    it('fails when activation loses its CAS', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find.mockResolvedValue(factor({ status: 'PENDING' }));
      deps.bindings.activate.mockResolvedValue(false);
      expect(await code(mfa.verify(ctx, 'f-1', '1'))).toBe(mfaVerificationFailed().code);
      expect(deps.budget.fail).toHaveBeenCalled();
    });

    it('completes a replacement: removes old factor, ends elevations and sessions', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find
        .mockResolvedValueOnce(factor({ id: 'f-new', status: 'PENDING', replacesBindingId: 'f-old' }))
        .mockResolvedValueOnce(factor({ id: 'f-old', providerFactorId: 'pf-old' }));
      deps.provider.removeFactor.mockRejectedValue(new Error('provider'));
      await expect(mfa.verify(ctx, 'f-new', '1')).resolves.toEqual({
        status: 'REPLACED',
        sessionsRevoked: true,
      });
      expect(deps.budget.reserve).toHaveBeenCalledWith('u-1', 'MFA_REPLACE', NOW);
      expect(deps.provider.removeFactor).toHaveBeenCalledWith('u-1', 'pf-old');
      expect(deps.elevations.endAssuranceOnFactorChange).toHaveBeenCalledWith(
        { tenantId: 't-1', userId: 'u-1' },
        NOW,
      );
      expect(deps.sessions.revokeAll).toHaveBeenCalledWith('u-1');
    });

    it('replacement in identity scope skips elevation teardown and missing old factor', async () => {
      const { deps, mfa } = setup();
      deps.bindings.find
        .mockResolvedValueOnce(
          factor({ status: 'PENDING', replacesBindingId: 'f-old', enrolmentTenantId: null }),
        )
        .mockResolvedValueOnce(null);
      await mfa.verify({ ...ctx, tenantId: null }, 'f-1', '1');
      expect(deps.provider.removeFactor).not.toHaveBeenCalled();
      expect(deps.elevations.endAssuranceOnFactorChange).not.toHaveBeenCalled();
      expect(deps.sessions.revokeAll).toHaveBeenCalled();
    });
  });
});
