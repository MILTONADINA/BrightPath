import { CEREMONY_LIMITS } from './ceremony-catalogue';
import { MfaCeremony, type MfaCeremonyDeps } from './mfa-ceremony.helper';
import type { CeremonyContext } from './ceremony-context.helper';
import type { FactorBindingRow } from './mfa-binding.store';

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

function build() {
  const bindings = {
    active: jest.fn().mockResolvedValue([]),
    find: jest.fn(),
    createPending: jest.fn().mockResolvedValue('ref-1'),
    abandon: jest.fn().mockResolvedValue(undefined),
    activate: jest.fn().mockResolvedValue(true),
  };
  const budget = {
    reserve: jest.fn().mockResolvedValue('resv'),
    fail: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
  };
  const provider = {
    enrollTotp: jest
      .fn()
      .mockResolvedValue({ factorId: 'pf-new', otpauthUri: 'otpauth://x' }),
    verifyTotp: jest.fn().mockResolvedValue(true),
    removeFactor: jest.fn().mockResolvedValue(undefined),
  };
  const elevations = {
    decide: jest.fn().mockResolvedValue({ elevated: true }),
    endAssuranceOnFactorChange: jest.fn().mockResolvedValue(undefined),
  };
  const sessions = { revokeAll: jest.fn().mockResolvedValue(undefined) };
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
    deps,
    bindings,
    budget,
    provider,
    elevations,
    sessions,
    signals,
    svc: new MfaCeremony(deps as unknown as MfaCeremonyDeps),
  };
}

describe('MfaCeremony', () => {
  it('enrols the first factor without elevation and binds it to the session', async () => {
    const t = build();
    const r = await t.svc.enroll(ctx(), 'intent-1');
    expect(r.factorRef).toBe('ref-1');
    expect(r.expiresAt.getTime()).toBe(
      NOW + CEREMONY_LIMITS.enrolmentPendingMs,
    );
    expect(t.elevations.decide).not.toHaveBeenCalled();
    expect(t.bindings.createPending).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u1',
        sessionId: 's1',
        generation: 2,
        handleDigest: 'h1',
        tenantId: 't1',
        replacesBindingId: null,
        intentId: 'intent-1',
      }),
    );
  });

  it('refuses enrolment past the active factor limit', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue(
      Array.from({ length: CEREMONY_LIMITS.maxActiveFactors }, (_, i) =>
        row({ id: `a${i}`, status: 'ACTIVE' }),
      ),
    );
    await expect(t.svc.enroll(ctx(), 'i')).rejects.toBeDefined();
    expect(t.provider.enrollTotp).not.toHaveBeenCalled();
  });

  it('requires a FACTOR_CHANGE elevation for a further factor (tenant scoped)', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([
      row({
        id: 'a1',
        status: 'ACTIVE',
        providerFactorId: 'pfA',
        factorVersion: 4,
      }),
    ]);
    t.elevations.decide.mockResolvedValue({ elevated: false });
    await expect(t.svc.enroll(ctx(), 'i')).rejects.toBeDefined();
    expect(t.elevations.decide).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        userId: 'u1',
        sessionId: 's1',
        sessionGeneration: 2,
        purpose: 'FACTOR_CHANGE',
        currentFactor: { id: 'pfA', version: 4 },
      }),
      NOW,
    );
    expect(t.provider.enrollTotp).not.toHaveBeenCalled();
  });

  it('denies a further factor to an identity-scope session without consulting elevations', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([row({ status: 'ACTIVE' })]);
    await expect(
      t.svc.enroll(ctx({ tenantId: null }), 'i'),
    ).rejects.toBeDefined();
    expect(t.elevations.decide).not.toHaveBeenCalled();
  });

  it('accepts elevation proved by a later active factor', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([
      row({ id: 'a1', status: 'ACTIVE' }),
      row({ id: 'a2', status: 'ACTIVE', providerFactorId: 'pfB' }),
    ]);
    t.elevations.decide
      .mockResolvedValueOnce({ elevated: false })
      .mockResolvedValueOnce({ elevated: true });
    await expect(t.svc.replace(ctx(), 'a1', 'i')).resolves.toMatchObject({
      factorRef: 'ref-1',
    });
    expect(t.elevations.decide).toHaveBeenCalledTimes(2);
  });

  it('fails closed when the pending binding cannot be created', async () => {
    const t = build();
    t.bindings.createPending.mockResolvedValue(null);
    await expect(t.svc.enroll(ctx(), 'i')).rejects.toBeDefined();
  });

  it('replace: unknown factor ref is denied before any elevation check', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([row({ id: 'a1', status: 'ACTIVE' })]);
    await expect(t.svc.replace(ctx(), 'other', 'i')).rejects.toBeDefined();
    expect(t.elevations.decide).not.toHaveBeenCalled();
  });

  it('replace: requires elevation, then records the replaced binding', async () => {
    const t = build();
    t.bindings.active.mockResolvedValue([row({ id: 'a1', status: 'ACTIVE' })]);
    t.elevations.decide.mockResolvedValueOnce({ elevated: false });
    await expect(t.svc.replace(ctx(), 'a1', 'i')).rejects.toBeDefined();
    await t.svc.replace(ctx(), 'a1', 'i2');
    expect(t.bindings.createPending).toHaveBeenCalledWith(
      expect.objectContaining({ replacesBindingId: 'a1', intentId: 'i2' }),
    );
  });

  describe('verify', () => {
    it.each([null, row({ status: 'ACTIVE' })])(
      'rejects a missing or non-pending binding (%#)',
      async (b) => {
        const t = build();
        t.bindings.find.mockResolvedValue(b);
        await expect(t.svc.verify(ctx(), 'b1', '123456')).rejects.toBeDefined();
        expect(t.budget.reserve).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['SUBJECT_SWAPPED', { enrolmentSessionId: 's1' }, ctx({ userId: 'u2' })],
      ['TENANT_SWAPPED', {}, ctx({ tenantId: 't9' })],
      ['TENANT_SWAPPED', {}, ctx({ tenantId: null })],
      ['TENANT_SWAPPED', { enrolmentTenantId: null }, ctx()],
      ['BROWSER_SWAPPED', {}, ctx({ handleDigest: 'hX' })],
      ['STALE_SESSION', {}, ctx({ generation: 3 })],
    ])('abandons the enrolment and signals on %s', async (reason, over, c) => {
      const t = build();
      t.bindings.find.mockResolvedValue(row(over as Partial<FactorBindingRow>));
      await expect(t.svc.verify(c, 'b1', '123456')).rejects.toBeDefined();
      expect(t.bindings.abandon).toHaveBeenCalledWith(c.userId, 'b1');
      expect(t.signals.emit).toHaveBeenCalledWith(
        expect.objectContaining({ reason, ref: 'b1', ceremony: 'MFA_VERIFY' }),
      );
      expect(t.budget.reserve).not.toHaveBeenCalled();
      expect(t.provider.verifyTotp).not.toHaveBeenCalled();
    });

    it('treats a null enrolment tenant as an empty tenant when comparing', async () => {
      const t = build();
      t.bindings.find.mockResolvedValue(row({ enrolmentTenantId: null }));
      await expect(
        t.svc.verify(ctx({ tenantId: null }), 'b1', '1'),
      ).resolves.toMatchObject({ status: 'ACTIVATED' });
    });

    it('activates a first factor, releases the budget and signals', async () => {
      const t = build();
      t.bindings.find.mockResolvedValue(row());
      await expect(t.svc.verify(ctx(), 'b1', '123456')).resolves.toEqual({
        status: 'ACTIVATED',
        sessionsRevoked: false,
      });
      expect(t.budget.reserve).toHaveBeenCalledWith('u1', 'MFA_ENROLL', NOW);
      expect(t.budget.release).toHaveBeenCalledWith('resv');
      expect(t.sessions.revokeAll).not.toHaveBeenCalled();
    });

    it('charges a failure when the code is wrong', async () => {
      const t = build();
      t.bindings.find.mockResolvedValue(row());
      t.provider.verifyTotp.mockResolvedValue(false);
      await expect(t.svc.verify(ctx(), 'b1', '000000')).rejects.toBeDefined();
      expect(t.budget.fail).toHaveBeenCalledWith('resv');
      expect(t.bindings.activate).not.toHaveBeenCalled();
      expect(t.budget.release).not.toHaveBeenCalled();
    });

    it('treats a provider throw as a failed verification', async () => {
      const t = build();
      t.bindings.find.mockResolvedValue(row());
      t.provider.verifyTotp.mockRejectedValue(new Error('down'));
      await expect(t.svc.verify(ctx(), 'b1', '1')).rejects.toBeDefined();
      expect(t.budget.fail).toHaveBeenCalled();
    });

    it('rejects a replayed TOTP step (activate returns false) as a failure', async () => {
      const t = build();
      t.bindings.find.mockResolvedValue(row());
      t.bindings.activate.mockResolvedValue(false);
      await expect(t.svc.verify(ctx(), 'b1', '1')).rejects.toBeDefined();
      expect(t.budget.fail).toHaveBeenCalledWith('resv');
    });

    it('replacement removes the old factor, ends assurance and revokes every session', async () => {
      const t = build();
      t.bindings.find
        .mockResolvedValueOnce(row({ replacesBindingId: 'old' }))
        .mockResolvedValueOnce(
          row({ id: 'old', providerFactorId: 'pf-old', status: 'ACTIVE' }),
        );
      await expect(t.svc.verify(ctx(), 'b1', '1')).resolves.toEqual({
        status: 'REPLACED',
        sessionsRevoked: true,
      });
      expect(t.budget.reserve).toHaveBeenCalledWith('u1', 'MFA_REPLACE', NOW);
      expect(t.provider.removeFactor).toHaveBeenCalledWith(
        'u1',
        'pf-old',
        ctx(),
      );
      expect(t.elevations.endAssuranceOnFactorChange).toHaveBeenCalledWith(
        { tenantId: 't1', userId: 'u1' },
        NOW,
      );
      expect(t.sessions.revokeAll).toHaveBeenCalledWith('u1');
    });

    it('replacement still revokes sessions when the old factor is gone or removal fails; identity scope skips elevation end', async () => {
      const t = build();
      t.bindings.find
        .mockResolvedValueOnce(
          row({ replacesBindingId: 'old', enrolmentTenantId: null }),
        )
        .mockResolvedValueOnce(row({ id: 'old' }));
      t.provider.removeFactor.mockRejectedValue(new Error('x'));
      await expect(
        t.svc.verify(ctx({ tenantId: null }), 'b1', '1'),
      ).resolves.toMatchObject({ sessionsRevoked: true });
      expect(t.elevations.endAssuranceOnFactorChange).not.toHaveBeenCalled();
      const u = build();
      u.bindings.find
        .mockResolvedValueOnce(row({ replacesBindingId: 'old' }))
        .mockResolvedValueOnce(null);
      await u.svc.verify(ctx(), 'b1', '1');
      expect(u.provider.removeFactor).not.toHaveBeenCalled();
      expect(u.sessions.revokeAll).toHaveBeenCalled();
    });
  });

  it('defaults the clock to Date.now', async () => {
    const t = build();
    const svc = new MfaCeremony({
      ...t.deps,
      now: undefined,
    } as unknown as MfaCeremonyDeps);
    const r = await svc.enroll(ctx(), 'i');
    expect(r.expiresAt.getTime()).toBeGreaterThan(Date.now() - 5000);
  });
});
