import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { BffMfaLifecycle } from './bff-mfa.helper';
import { ELEVATION_WINDOW_SECONDS } from './bff-mfa-proof.helper';

const userId = '20000000-0000-4000-8000-000000000007';
const tenantId = '30000000-0000-4000-8000-000000000007';
const email = 'admin@school.example';
const factorId = '50000000-0000-4000-8000-000000000001';
const T0 = Date.UTC(2026, 10, 9, 12, 0, 0);

/** Principal whose amr claim was signed at `at` (ms). */
function principalAt(at: number, methods: string[] = ['password', 'totp']) {
  return {
    sub: userId,
    userId,
    email,
    tenant_id: tenantId,
    role: 'authenticated',
    sessionId: 'provider-session',
    amr: methods.map((method) => ({
      method,
      timestamp: Math.floor(at / 1000),
    })),
  };
}

interface StoreFake {
  load: jest.Mock;
  claimRefresh: jest.Mock;
  finishRefresh: jest.Mock;
  failRefresh: jest.Mock;
  revoke: jest.Mock;
  revokeAll: jest.Mock;
}
interface ProviderFake {
  listFactors: jest.Mock;
  enrollTotp: jest.Mock;
  challengeFactor: jest.Mock;
  verifyFactor: jest.Mock;
  deleteFactor: jest.Mock;
  signOut: jest.Mock;
}

function build(options: { clock: { now: number }; principal?: object }) {
  const principal = options.principal ?? principalAt(T0);
  const store: StoreFake = {
    load: jest.fn(async () => ({
      binding: { userId, tenantId, sessionId: 'bff', generation: 0 },
      credentials: { accessToken: 'old-access', refreshToken: 'old-refresh' },
      idleExpiresAt: new Date(T0 + 900_000),
      absoluteExpiresAt: new Date(T0 + 3_600_000),
    })),
    claimRefresh: jest.fn(async () => ({
      binding: { userId, tenantId, sessionId: 'bff', generation: 0 },
      credentials: { accessToken: 'old-access', refreshToken: 'old-refresh' },
      idleExpiresAt: new Date(T0 + 30_000),
      absoluteExpiresAt: new Date(T0 + 3_600_000),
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
  const provider: ProviderFake = {
    listFactors: jest.fn(async () => [
      { id: factorId, type: 'totp', status: 'verified' },
    ]),
    enrollTotp: jest.fn(async () => ({
      factorId,
      qrCode: 'data:image/svg+xml;base64,AAAA',
      secret: 'JBSWY3DPEHPK3PXP',
      uri: 'otpauth://totp/x',
    })),
    challengeFactor: jest.fn(async () => 'challenge-1'),
    verifyFactor: jest.fn(async () => ({
      accessToken: 'aal2-access',
      refreshToken: 'aal2-refresh',
    })),
    deleteFactor: jest.fn(async () => undefined),
    signOut: jest.fn(async () => undefined),
  };
  const password = {
    password: jest.fn(async () => ({
      accessToken: 'grant-access',
      refreshToken: 'grant-refresh',
    })),
  };
  const strategy = {
    validateProviderAccessToken: jest.fn(async () => principal),
  };
  const authenticator = { authenticate: jest.fn(async () => principal) };
  const lifecycle = new BffMfaLifecycle(
    store,
    provider,
    password,
    strategy,
    authenticator,
    { idleMs: 900_000, absoluteMs: 3_600_000, refreshAttemptMs: 30_000 },
    () => options.clock.now,
    { allow: jest.fn(async () => true) },
  );
  return { lifecycle, store, provider, password, strategy };
}

async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (e: unknown) => e,
  );
}

describe('BffMfaLifecycle (provider TOTP on the BFF session, FR-004)', () => {
  describe('enrolment', () => {
    it('returns factor material once when no enrolment is pending', async () => {
      const { lifecycle, provider } = build({ clock: { now: T0 } });
      const material = await lifecycle.enroll('handle');
      expect(material.secret).toBe('JBSWY3DPEHPK3PXP');
      expect(provider.enrollTotp).toHaveBeenCalledWith('old-access');
    });

    it('replaces a stale pending factor on re-enrolment, without leaking material', async () => {
      const { lifecycle, provider } = build({ clock: { now: T0 } });
      provider.listFactors.mockResolvedValueOnce([
        { id: factorId, type: 'totp', status: 'unverified' },
      ]);
      const material = await lifecycle.enroll('handle');
      expect(provider.deleteFactor).toHaveBeenCalledWith(
        'old-access',
        factorId,
      );
      expect(provider.enrollTotp).toHaveBeenCalledWith('old-access');
      expect(material.secret).toBe('JBSWY3DPEHPK3PXP');
    });
  });

  describe('challenge', () => {
    it('verifies the code and rotates custody to the aal2 tokens', async () => {
      const { lifecycle, store, provider } = build({ clock: { now: T0 } });
      const session = await lifecycle.challenge('handle', '123456');
      expect(provider.verifyFactor).toHaveBeenCalledWith(
        'old-access',
        factorId,
        'challenge-1',
        '123456',
      );
      expect(store.claimRefresh).toHaveBeenCalledWith(
        'handle',
        new Date(T0 + 30_000),
      );
      expect(store.finishRefresh).toHaveBeenCalledWith(
        expect.objectContaining({ attemptId: 'attempt-1' }),
        { accessToken: 'aal2-access', refreshToken: 'aal2-refresh' },
        expect.any(Date),
      );
      expect(session.handle).toBe('new-handle');
    });

    it('a wrong code is refused and leaves the custody untouched', async () => {
      const { lifecycle, store, provider } = build({ clock: { now: T0 } });
      provider.verifyFactor.mockRejectedValueOnce(
        new UnauthorizedException('Verification code was not accepted'),
      );
      const error = await failureOf(lifecycle.challenge('handle', '000000'));
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(store.claimRefresh).not.toHaveBeenCalled();
      expect(store.finishRefresh).not.toHaveBeenCalled();
    });

    it('refuses with a stable code when no verified factor exists', async () => {
      const { lifecycle, provider, store } = build({ clock: { now: T0 } });
      provider.listFactors.mockResolvedValueOnce([]);
      const error = await failureOf(lifecycle.challenge('handle', '123456'));
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'MFA_FACTOR_NOT_ENROLLED',
      });
      expect(store.claimRefresh).not.toHaveBeenCalled();
    });
  });

  describe('elevation (fresh password plus TOTP)', () => {
    it('uses the grant of the same user, then ends the previous provider session', async () => {
      const { lifecycle, password, provider, store } = build({
        clock: { now: T0 },
      });
      const session = await lifecycle.elevate('handle', 'pw-1', '123456');
      expect(password.password).toHaveBeenCalledWith(email, 'pw-1');
      expect(provider.verifyFactor).toHaveBeenCalledWith(
        'grant-access',
        factorId,
        'challenge-1',
        '123456',
      );
      expect(store.finishRefresh).toHaveBeenCalledWith(
        expect.anything(),
        { accessToken: 'aal2-access', refreshToken: 'aal2-refresh' },
        expect.any(Date),
      );
      expect(provider.signOut).toHaveBeenCalledWith('old-access', 'local');
      expect(session.handle).toBe('new-handle');
    });

    it('a wrong password is refused before any factor call', async () => {
      const { lifecycle, password, provider, store } = build({
        clock: { now: T0 },
      });
      password.password.mockRejectedValueOnce(
        new UnauthorizedException('Authentication failed'),
      );
      const error = await failureOf(lifecycle.elevate('handle', 'bad', '1'));
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(provider.challengeFactor).not.toHaveBeenCalled();
      expect(store.finishRefresh).not.toHaveBeenCalled();
    });

    it('a grant for a different user is denied and never becomes custody', async () => {
      const { lifecycle, provider, store, strategy } = build({
        clock: { now: T0 },
      });
      const other = '20000000-0000-4000-8000-000000000999';
      strategy.validateProviderAccessToken.mockResolvedValueOnce({
        ...principalAt(T0),
        userId: other,
        sub: other,
      });
      const error = await failureOf(
        lifecycle.elevate('handle', 'pw', '123456'),
      );
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(provider.challengeFactor).not.toHaveBeenCalled();
      expect(store.finishRefresh).not.toHaveBeenCalled();
    });

    it('a wrong code ends the grant session locally and rotates nothing', async () => {
      const { lifecycle, provider, store } = build({ clock: { now: T0 } });
      provider.verifyFactor.mockRejectedValueOnce(
        new UnauthorizedException('Verification code was not accepted'),
      );
      const error = await failureOf(
        lifecycle.elevate('handle', 'pw', '000000'),
      );
      expect(error).toBeInstanceOf(UnauthorizedException);
      expect(provider.signOut).toHaveBeenCalledWith('grant-access', 'local');
      expect(provider.signOut).not.toHaveBeenCalledWith('old-access', 'local');
      expect(store.finishRefresh).not.toHaveBeenCalled();
    });
  });

  describe('removal requires a fresh elevation (15 minutes, fake clock)', () => {
    it('is refused with STEP_UP_REQUIRED when the proof is stale and deletes nothing', async () => {
      const { lifecycle, provider, store } = build({
        clock: { now: T0 },
        principal: principalAt(T0 - 60 * 60 * 1000),
      });
      const error = await failureOf(lifecycle.remove('handle', factorId));
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'STEP_UP_REQUIRED',
      });
      expect(provider.deleteFactor).not.toHaveBeenCalled();
      expect(store.revokeAll).not.toHaveBeenCalled();
    });

    it('is allowed at 900 s after the proof and refused at 901 s', async () => {
      const clock = { now: T0 };
      const principal = principalAt(T0);
      const first = build({ clock, principal });
      clock.now = T0 + ELEVATION_WINDOW_SECONDS * 1000;
      await expect(
        first.lifecycle.remove('handle', factorId),
      ).resolves.toBeUndefined();
      expect(first.provider.deleteFactor).toHaveBeenCalledWith(
        'old-access',
        factorId,
      );

      const second = build({ clock, principal });
      clock.now = T0 + (ELEVATION_WINDOW_SECONDS + 1) * 1000;
      const error = await failureOf(
        second.lifecycle.remove('handle', factorId),
      );
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'STEP_UP_REQUIRED',
      });
      expect(second.provider.deleteFactor).not.toHaveBeenCalled();
    });

    it('a fresh TOTP without a fresh password is not enough', async () => {
      const { lifecycle, provider } = build({
        clock: { now: T0 },
        principal: principalAt(T0, ['totp']),
      });
      const error = await failureOf(lifecycle.remove('handle', factorId));
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'STEP_UP_REQUIRED',
      });
      expect(provider.deleteFactor).not.toHaveBeenCalled();
    });

    it('with fresh elevation, ends every BFF session and the provider sessions', async () => {
      const { lifecycle, provider, store } = build({ clock: { now: T0 } });
      await lifecycle.remove('handle', factorId);
      expect(provider.deleteFactor).toHaveBeenCalledWith(
        'old-access',
        factorId,
      );
      expect(store.revokeAll).toHaveBeenCalledWith(userId);
      expect(provider.signOut).toHaveBeenCalledWith('old-access', 'global');
    });
  });
});
