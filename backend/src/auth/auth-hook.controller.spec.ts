import { CeremonyReleaseGuard } from '../auth-ceremonies/ceremony-release.guard';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthHookController } from './auth-hook.controller';
import {
  AuthHookSecretGuard,
  AUTH_HOOK_SECRET_ENV,
  isAuthHookConfigured,
} from './auth-hook-secret.guard';
import { SecurityService } from '../security/security.service';
import { callbackContractSatisfied } from '../common/graph-security-principal-threat-policy-helper';
import { assertSupportElevationNotExpired } from './security-principal-threat.helper';
import { AuthHookCallbackContractGuard } from './auth-hook-callback-contract.helper';

/**
 * Account lockout needs an ATTESTED failure signal. The backend never sees a
 * failed sign-in (Supabase Auth does the credential check, and
 * POST /auth/session/login fires only after success with success:true
 * hardcoded), so the lockout branch was unreachable and every tenant's
 * max_login_attempts was decoration.
 *
 * The tempting shortcut — let the portal report its own failures — would make
 * an unauthenticated "user X failed to log in" endpoint, i.e. a button that
 * locks any account on demand. Hence the shared secret.
 */
describe('AuthHookController', () => {
  const security = {
    recordLoginAttempt: jest.fn().mockResolvedValue(undefined),
    checkAndLockAccount: jest.fn().mockResolvedValue({ locked: false }),
  };
  const controller = new AuthHookController(
    security as unknown as SecurityService,
  );

  beforeEach(() => jest.clearAllMocks());

  // O-05-3 (feature 05): a reported failure only records the attempt; it never
  // drives checkAndLockAccount (victim-lockout lever) and the route itself is
  // denied by CeremonyReleaseGuard in release 1.
  it('records a failed attempt WITHOUT running the lockout check', async () => {
    await controller.recordLoginAttempt({
      user_id: 'u-1',
      success: false,
      ip_address: '10.0.0.1',
    });

    expect(security.recordLoginAttempt).toHaveBeenCalledWith(
      'u-1',
      '10.0.0.1',
      false,
    );
    expect(security.checkAndLockAccount).not.toHaveBeenCalled();
  });

  it('records a success WITHOUT running the lockout check', async () => {
    await controller.recordLoginAttempt({ user_id: 'u-1', success: true });

    expect(security.recordLoginAttempt).toHaveBeenCalledWith(
      'u-1',
      'unknown',
      true,
    );
    expect(security.checkAndLockAccount).not.toHaveBeenCalled();
  });
});

describe('AuthHookSecretGuard', () => {
  const guard = new AuthHookSecretGuard();
  const ORIGINAL = process.env[AUTH_HOOK_SECRET_ENV];

  const ctx = (authorization?: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization } }),
      }),
    }) as unknown as ExecutionContext;

  afterEach(() => {
    if (ORIGINAL === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
    else process.env[AUTH_HOOK_SECRET_ENV] = ORIGINAL;
  });

  // Fail CLOSED: an unconfigured deployment must refuse the endpoint, not leave
  // an unauthenticated account-lockout trigger exposed to the internet.
  it('refuses every request when the secret is unset', () => {
    delete process.env[AUTH_HOOK_SECRET_ENV];
    expect(() => guard.canActivate(ctx('Bearer anything'))).toThrow(
      UnauthorizedException,
    );
  });

  it('rejects a wrong or missing bearer', () => {
    process.env[AUTH_HOOK_SECRET_ENV] = 'right-secret';
    expect(() => guard.canActivate(ctx('Bearer wrong-secret'))).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(ctx('Bearer short'))).toThrow(
      UnauthorizedException,
    );
    expect(() => guard.canActivate(ctx(undefined))).toThrow(
      UnauthorizedException,
    );
  });

  it('accepts the configured bearer', () => {
    process.env[AUTH_HOOK_SECRET_ENV] = 'right-secret';
    expect(guard.canActivate(ctx('Bearer right-secret'))).toBe(true);
  });

  it('isAuthHookConfigured reflects the deployment state', () => {
    delete process.env[AUTH_HOOK_SECRET_ENV];
    expect(isAuthHookConfigured()).toBe(false);
    process.env[AUTH_HOOK_SECRET_ENV] = 's';
    expect(isAuthHookConfigured()).toBe(true);
  });
});

/**
 * Feature 82 D4 anchor (BP-BLUEPRINT-0421-AC-001, FR-010, US-82.5). The
 * provider callback surface keeps its own secret check even though it is
 * @Public; an expired support elevation fails with its own distinct code.
 */
describe('BPB-SECURITY-PRINCIPAL-THREAT surface', () => {
  it('BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      AuthHookController,
    ) as unknown[];
    expect(guards).toContain(AuthHookSecretGuard);

    const previous = process.env[AUTH_HOOK_SECRET_ENV];
    const reqWith = (headers: Record<string, string>) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ headers }) }),
      }) as unknown as ExecutionContext;
    try {
      // Kill switch: no secret configured -> fail closed, never public.
      delete process.env[AUTH_HOOK_SECRET_ENV];
      expect(() => new AuthHookSecretGuard().canActivate(reqWith({}))).toThrow(
        UnauthorizedException,
      );
      process.env[AUTH_HOOK_SECRET_ENV] = 'feature-82-secret';
      expect(() => new AuthHookSecretGuard().canActivate(reqWith({}))).toThrow(
        UnauthorizedException,
      );
      expect(
        new AuthHookSecretGuard().canActivate(
          reqWith({ authorization: 'Bearer feature-82-secret' }),
        ),
      ).toBe(true);
    } finally {
      if (previous === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
      else process.env[AUTH_HOOK_SECRET_ENV] = previous;
    }

    const contract = {
      provider: 'identity-provider',
      operationId: 'auth.hook.login_attempt',
      publishedOperations: ['auth.hook.login_attempt'],
      maxClockSkewMs: 300_000,
    };
    const now = new Date('2026-11-10T12:00:00.000Z');
    expect(
      callbackContractSatisfied(
        {
          operationId: contract.operationId,
          rawAuthenticationVerified: false,
          inputValid: true,
          correlationKey: 'c',
          correlatedTenantId: 't',
          idempotencyKey: 'i',
          sentAt: now,
        },
        contract,
        now,
      ),
    ).toEqual({
      satisfied: false,
      rejection: 'CALLBACK_UNAUTHENTICATED',
      publicFallback: false,
    });

    let expired: unknown;
    try {
      assertSupportElevationNotExpired(
        {
          started_at: new Date(now.getTime() - 61 * 60_000),
          expires_at: new Date(now.getTime() - 60_000),
        },
        now,
      );
    } catch (error) {
      expired = error;
    }
    expect(expired).toMatchObject({
      status: 403,
      response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
    });
  });
});

/**
 * US-82.5 (BP-BLUEPRINT-0421-AC-001): the login-attempt callback evaluates the
 * full FR-010 contract per request after the secret check, and a callback that
 * fails either check is refused with its own contract, never served publicly.
 */
describe('US-82.5 provider callback carries no wildcard authority', () => {
  const ORIGINAL = process.env[AUTH_HOOK_SECRET_ENV];
  afterEach(() => {
    if (ORIGINAL === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
    else process.env[AUTH_HOOK_SECRET_ENV] = ORIGINAL;
  });

  const ctx = (headers: Record<string, string>, body: unknown) =>
    ({
      switchToHttp: () => ({ getRequest: () => ({ headers, body }) }),
    }) as unknown as ExecutionContext;

  it('US-82.5 an unauthenticated callback fails its own contract and a correlated one passes', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      AuthHookController,
    ) as unknown[];
    // FR-002 (feature 05): the ceremony release gate precedes both.
    expect(guards).toEqual([
      CeremonyReleaseGuard,
      AuthHookSecretGuard,
      AuthHookCallbackContractGuard,
    ]);

    process.env[AUTH_HOOK_SECRET_ENV] = 'us-82-5-secret';
    const body = {
      user_id: '7d0f5c1e-4b8a-4f3e-9c2d-1a2b3c4d5e6f',
      success: false,
    };
    const fresh = String(Math.floor(Date.now() / 1000));
    const unauthenticated = ctx(
      { 'webhook-id': 'msg_1', 'webhook-timestamp': fresh },
      body,
    );
    expect(() =>
      new AuthHookSecretGuard().canActivate(unauthenticated),
    ).toThrow(UnauthorizedException);
    let contractError: unknown;
    try {
      new AuthHookCallbackContractGuard().canActivate(unauthenticated);
    } catch (error) {
      contractError = error;
    }
    expect(contractError).toMatchObject({
      status: 401,
      response: {
        code: 'AUTH.CALLBACK.UNAUTHENTICATED',
        details: { publicFallback: false },
      },
    });

    const uncorrelated = ctx(
      { authorization: 'Bearer us-82-5-secret', 'webhook-timestamp': fresh },
      body,
    );
    expect(() =>
      new AuthHookCallbackContractGuard().canActivate(uncorrelated),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'AUTH.CALLBACK.CORRELATION_MISSING',
        }),
      }),
    );

    const ok = ctx(
      {
        authorization: 'Bearer us-82-5-secret',
        'webhook-id': 'msg_1',
        'webhook-timestamp': fresh,
      },
      body,
    );
    expect(new AuthHookCallbackContractGuard().canActivate(ok)).toBe(true);
  });
});
