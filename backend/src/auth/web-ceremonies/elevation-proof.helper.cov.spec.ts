import {
  ElevationProofCeremony,
  type ElevationProofDeps,
} from './elevation-proof.helper';
import type { CeremonyContext } from './ceremony-context.helper';

const ctx = (over: Partial<CeremonyContext> = {}): CeremonyContext =>
  ({
    tenantId: 't1',
    userId: 'u1',
    sessionId: 's1',
    generation: 3,
    ...over,
  }) as CeremonyContext;
const proof = { password: 'pw', factorRef: 'f1', code: '123456' };
const expiresAt = new Date('2026-06-01T00:10:00Z');

function build(over: Record<string, unknown> = {}) {
  const deps = {
    bindings: {
      active: jest
        .fn()
        .mockResolvedValue([
          { id: 'f1', providerFactorId: 'pf1', factorVersion: 7 },
        ]),
      recordStep: jest.fn().mockResolvedValue(true),
    },
    budget: {
      reserve: jest.fn().mockResolvedValue('res'),
      fail: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
    },
    provider: {
      verifyPassword: jest.fn().mockResolvedValue(true),
      verifyTotp: jest.fn().mockResolvedValue(true),
    },
    elevations: { grant: jest.fn().mockResolvedValue({ expiresAt }) },
    signals: { emit: jest.fn() },
    now: () => 1_700_000_000_000,
    ...over,
  };
  return {
    deps,
    svc: new ElevationProofCeremony(deps as unknown as ElevationProofDeps),
  };
}

describe('ElevationProofCeremony', () => {
  it('refuses identity-scope sessions (no tenant) before touching any store', async () => {
    const { svc, deps } = build();
    await expect(
      svc.elevate(ctx({ tenantId: null }), 'ROLE_GRANT', proof),
    ).rejects.toThrow();
    expect(deps.bindings.active).not.toHaveBeenCalled();
    expect(deps.budget.reserve).not.toHaveBeenCalled();
  });

  it('refuses a factor that is not one of the principal active factors', async () => {
    const { svc, deps } = build();
    await expect(
      svc.elevate(ctx(), 'ROLE_GRANT', { ...proof, factorRef: 'other' }),
    ).rejects.toThrow();
    expect(deps.provider.verifyPassword).not.toHaveBeenCalled();
  });

  it('grants elevation scoped to the exact session and emits a signal on success', async () => {
    const { svc, deps } = build();
    await expect(svc.elevate(ctx(), 'FACTOR_CHANGE', proof)).resolves.toEqual({
      expiresAt,
    });
    expect(deps.budget.release).toHaveBeenCalledWith('res');
    expect(deps.elevations.grant.mock.calls[0][0]).toEqual({
      tenantId: 't1',
      userId: 'u1',
      sessionId: 's1',
      sessionGeneration: 3,
    });
    expect(deps.elevations.grant.mock.calls[0][1]).toBe('FACTOR_CHANGE');
    expect(deps.elevations.grant.mock.calls[0][2]).toEqual({
      id: 'pf1',
      version: 7,
    });
    expect(deps.signals.emit).toHaveBeenCalledWith(
      expect.objectContaining({
        signal: 'elevation.granted',
        ceremony: 'ELEVATE',
        reason: 'FACTOR_CHANGE',
      }),
    );
  });

  it.each([
    [
      'password provider rejects',
      { verifyPassword: jest.fn().mockRejectedValue(new Error('x')) },
    ],
    [
      'totp provider rejects',
      { verifyTotp: jest.fn().mockRejectedValue(new Error('x')) },
    ],
    ['password wrong', { verifyPassword: jest.fn().mockResolvedValue(false) }],
    [
      'provider throws synchronously',
      {
        verifyPassword: jest.fn(() => {
          throw new Error('sync');
        }),
      },
    ],
  ])('fails the budget and never grants when %s', async (_n, provider) => {
    const { svc, deps } = build({
      provider: {
        verifyPassword: jest.fn().mockResolvedValue(true),
        verifyTotp: jest.fn().mockResolvedValue(true),
        ...provider,
      },
    });
    await expect(svc.elevate(ctx(), 'ROLE_GRANT', proof)).rejects.toThrow();
    expect(deps.budget.fail).toHaveBeenCalledWith('res');
    expect(deps.elevations.grant).not.toHaveBeenCalled();
  });

  it('rejects a replayed code in the same time step', async () => {
    const { svc, deps } = build();
    deps.bindings.recordStep.mockResolvedValue(false);
    await expect(
      svc.elevate(ctx(), 'TENANT_LIFECYCLE', proof),
    ).rejects.toThrow();
    expect(deps.budget.fail).toHaveBeenCalled();
    expect(deps.elevations.grant).not.toHaveBeenCalled();
  });

  it('defaults the clock to Date.now', async () => {
    const { deps } = build({ now: undefined });
    const svc = new ElevationProofCeremony(
      deps as unknown as ElevationProofDeps,
    );
    await expect(
      svc.elevate(ctx(), 'ROLE_GRANT', proof),
    ).resolves.toBeDefined();
  });
});
