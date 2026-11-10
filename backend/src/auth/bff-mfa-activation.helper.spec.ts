import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { BffMfaLifecycle } from './bff-mfa.helper';

/**
 * Full TOTP chain against a stateful provider that models factor status
 * transitions: enrol creates an unverified factor, a correct verify promotes it,
 * and a spent code cannot be replayed. Only a verified factor can elevate.
 */

const userId = '20000000-0000-4000-8000-000000000009';
const tenantId = '30000000-0000-4000-8000-00000000000a';
const email = 'owner@school.example';
const T0 = Date.UTC(2026, 10, 9, 12, 0, 0);
const ACTIVATE = '123456';
const ELEVATE = '246810';
const WRONG = '654321';

interface Factor {
  id: string;
  type: string;
  status: 'verified' | 'unverified';
}

function principalAt(at: number) {
  return {
    sub: userId,
    userId,
    email,
    tenant_id: tenantId,
    role: 'authenticated',
    sessionId: 'provider-session',
    amr: [
      { method: 'password', timestamp: Math.floor(at / 1000) },
      { method: 'totp', timestamp: Math.floor(at / 1000) },
    ],
  };
}

function statefulProvider() {
  let counter = 0;
  const factors: Factor[] = [];
  // Codes the authenticator would currently accept; a successful verify spends one.
  const allowed = new Set<string>();
  const deleted: string[] = [];
  const provider = {
    factors,
    deleted,
    allow: (code: string) => allowed.add(code),
    listFactors: jest.fn(async () => factors.map((f) => ({ ...f }))),
    enrollTotp: jest.fn(async () => {
      counter += 1;
      const id = `50000000-0000-4000-8000-00000000000${counter}`;
      factors.push({ id, type: 'totp', status: 'unverified' });
      return {
        factorId: id,
        qrCode: 'data:image/svg+xml;base64,AAAA',
        secret: 'JBSWY3DPEHPK3PXP',
        uri: 'otpauth://totp/x',
      };
    }),
    challengeFactor: jest.fn(async (_token: string, factorId: string) => {
      counter += 1;
      return `challenge-${counter}-${factorId}`;
    }),
    verifyFactor: jest.fn(
      async (
        _token: string,
        factorId: string,
        _challengeId: string,
        code: string,
      ) => {
        if (!allowed.has(code))
          throw new UnauthorizedException('Verification code was not accepted');
        allowed.delete(code);
        const factor = factors.find((f) => f.id === factorId);
        if (factor) factor.status = 'verified';
        return { accessToken: 'aal2-access', refreshToken: 'aal2-refresh' };
      },
    ),
    deleteFactor: jest.fn(async (_token: string, factorId: string) => {
      deleted.push(factorId);
      const index = factors.findIndex((f) => f.id === factorId);
      if (index >= 0) factors.splice(index, 1);
    }),
    signOut: jest.fn(async () => undefined),
  };
  return provider;
}

function build(now = T0) {
  const provider = statefulProvider();
  const store = {
    load: jest.fn(async () => ({
      binding: { userId, tenantId, sessionId: 'bff', generation: 0 },
      credentials: { accessToken: 'old-access', refreshToken: 'old-refresh' },
      idleExpiresAt: new Date(now + 900_000),
      absoluteExpiresAt: new Date(now + 3_600_000),
    })),
    claimRefresh: jest.fn(async () => ({
      binding: { userId, tenantId, sessionId: 'bff', generation: 0 },
      credentials: { accessToken: 'old-access', refreshToken: 'old-refresh' },
      idleExpiresAt: new Date(now + 30_000),
      absoluteExpiresAt: new Date(now + 3_600_000),
      attemptId: 'attempt-1',
    })),
    finishRefresh: jest.fn(async () => ({
      handle: 'new-handle',
      binding: { userId, tenantId, sessionId: 'bff', generation: 1 },
    })),
    failRefresh: jest.fn(async () => true),
    revoke: jest.fn(async () => true),
    revokeAll: jest.fn(async () => undefined),
  };
  const password = {
    password: jest.fn(async () => ({
      accessToken: 'grant-access',
      refreshToken: 'grant-refresh',
    })),
  };
  const strategy = {
    validateProviderAccessToken: jest.fn(async () => principalAt(now)),
  };
  const authenticator = {
    authenticate: jest.fn(async () => principalAt(now)),
  };
  const lifecycle = new BffMfaLifecycle(
    store,
    provider,
    password,
    strategy,
    authenticator,
    { idleMs: 900_000, absoluteMs: 3_600_000, refreshAttemptMs: 30_000 },
    () => now,
    { allow: async () => true },
  );
  return { lifecycle, provider, store };
}

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (e: unknown) => e,
  );
}

describe('BffMfaLifecycle activation chain (enrol -> activate -> elevate -> remove)', () => {
  it('a pending factor cannot elevate: elevation needs a verified factor', async () => {
    const { lifecycle, provider } = build();
    await lifecycle.enroll('handle');
    provider.allow(ELEVATE);
    const error = await failureOf(lifecycle.elevate('handle', 'pw', ELEVATE));
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toMatchObject({
      code: 'MFA_FACTOR_NOT_ENROLLED',
    });
  });

  it('a wrong code on the pending factor is refused and leaves it unverified', async () => {
    const { lifecycle, provider, store } = build();
    await lifecycle.enroll('handle');
    const error = await failureOf(lifecycle.challenge('handle', WRONG));
    expect(error).toBeInstanceOf(UnauthorizedException);
    expect(provider.factors[0].status).toBe('unverified');
    expect(store.finishRefresh).not.toHaveBeenCalled();
  });

  it('a correct code on the pending factor activates it and rotates to aal2', async () => {
    const { lifecycle, provider, store } = build();
    await lifecycle.enroll('handle');
    provider.allow(ACTIVATE);
    const session = await lifecycle.challenge('handle', ACTIVATE);
    expect(provider.factors[0].status).toBe('verified');
    expect(store.finishRefresh).toHaveBeenCalledTimes(1);
    expect(session.handle).toBe('new-handle');
  });

  it('replaying the spent code does not rotate custody again', async () => {
    const { lifecycle, provider, store } = build();
    await lifecycle.enroll('handle');
    provider.allow(ACTIVATE);
    await lifecycle.challenge('handle', ACTIVATE);
    const replay = await failureOf(lifecycle.challenge('handle', ACTIVATE));
    expect(replay).toBeInstanceOf(UnauthorizedException);
    expect(store.finishRefresh).toHaveBeenCalledTimes(1);
  });

  it('enrol -> activate -> elevate -> remove completes against provider transitions', async () => {
    const { lifecycle, provider, store } = build();
    await lifecycle.enroll('handle');
    provider.allow(ACTIVATE);
    await lifecycle.challenge('handle', ACTIVATE);
    const factorId = provider.factors[0].id;

    provider.allow(ELEVATE);
    await expect(
      lifecycle.elevate('handle', 'pw', WRONG),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(provider.factors[0].status).toBe('verified');

    await lifecycle.elevate('handle', 'pw', ELEVATE);
    await lifecycle.remove('handle', factorId);
    expect(provider.deleted).toEqual([factorId]);
    expect(store.revokeAll).toHaveBeenCalledWith(userId);
  });

  it('re-enrolment replaces a stale unverified factor instead of answering 409', async () => {
    const { lifecycle, provider } = build();
    const first = await lifecycle.enroll('handle');
    const second = await lifecycle.enroll('handle');
    expect(provider.deleted).toEqual([first.factorId]);
    expect(second.factorId).not.toBe(first.factorId);
    expect(provider.factors.map((f) => f.status)).toEqual(['unverified']);
  });
});
