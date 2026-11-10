import { ForbiddenException, HttpException } from '@nestjs/common';
import { BffMfaLifecycle } from './bff-mfa.helper';
import { CODE_ATTEMPT_BUDGET } from './bff-attempt-budget.helper';

/**
 * Item 6 (fix round 2): the TOTP remove route spends the same per-identity code
 * budget as challenge and elevate (5 attempts per 15 minutes).
 */

const USER = '20000000-0000-4000-8000-0000000000c1';
const TENANT = '30000000-0000-4000-8000-0000000000c1';
const FACTOR = '50000000-0000-4000-8000-0000000000c1';
const NOW = Date.UTC(2026, 10, 10, 9, 0, 0);
const STALE = NOW - 24 * 3_600_000;

function principalAt(at: number) {
  return {
    sub: USER,
    userId: USER,
    email: 'owner@school.example',
    tenant_id: TENANT,
    role: 'authenticated',
    sessionId: 'provider-session',
    amr: [
      { method: 'password', timestamp: Math.floor(at / 1000) },
      { method: 'totp', timestamp: Math.floor(at / 1000) },
    ],
  };
}

function build(options: { allow: boolean; signedAt: number }) {
  const budget = { allow: jest.fn(async () => options.allow) };
  const store = {
    load: jest.fn(async () => ({
      credentials: { accessToken: 'access-1', refreshToken: 'refresh-1' },
    })),
    revokeAll: jest.fn(async () => undefined),
  };
  const provider = {
    deleteFactor: jest.fn(async () => undefined),
    signOut: jest.fn(async () => undefined),
  };
  const authenticator = {
    authenticate: jest.fn(async () => principalAt(options.signedAt)),
  };
  const lifecycle = new BffMfaLifecycle(
    store as never,
    provider as never,
    {} as never,
    {} as never,
    authenticator as never,
    { idleMs: 1_000, absoluteMs: 1_000, refreshAttemptMs: 1_000 },
    () => NOW,
    budget,
  );
  return { lifecycle, budget, store, provider };
}

describe('TOTP remove shares the per-identity code budget (fix round 2, item 6)', () => {
  it('spends one code attempt for the user before the factor is removed', async () => {
    const { lifecycle, budget, provider, store } = build({
      allow: true,
      signedAt: NOW,
    });

    await expect(lifecycle.remove('handle', FACTOR)).resolves.toBeUndefined();

    expect(budget.allow).toHaveBeenCalledTimes(1);
    expect(budget.allow).toHaveBeenCalledWith(
      'mfa-code',
      USER,
      CODE_ATTEMPT_BUDGET,
    );
    expect(provider.deleteFactor).toHaveBeenCalledWith('access-1', FACTOR);
    expect(store.revokeAll).toHaveBeenCalledWith(USER);
  });

  it('answers 429 and touches nothing once the budget is spent', async () => {
    const { lifecycle, provider, store } = build({
      allow: false,
      signedAt: NOW,
    });

    const attempt = lifecycle.remove('handle', FACTOR);

    await expect(attempt).rejects.toBeInstanceOf(HttpException);
    await expect(attempt).rejects.toMatchObject({ status: 429 });
    expect(provider.deleteFactor).not.toHaveBeenCalled();
    expect(store.revokeAll).not.toHaveBeenCalled();
  });

  it('counts a step-up attempt that lacks fresh elevation as well', async () => {
    const { lifecycle, budget, provider } = build({
      allow: true,
      signedAt: STALE,
    });

    await expect(lifecycle.remove('handle', FACTOR)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(budget.allow).toHaveBeenCalledTimes(1);
    expect(provider.deleteFactor).not.toHaveBeenCalled();
  });
});
