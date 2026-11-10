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

  it('records a failed attempt AND runs the lockout check', async () => {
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
    expect(security.checkAndLockAccount).toHaveBeenCalledWith(
      'u-1',
      '10.0.0.1',
    );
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
    const guards = Reflect.getMetadata('__guards__', AuthHookController) as unknown[];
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
        { started_at: new Date(now.getTime() - 61 * 60_000), expires_at: new Date(now.getTime() - 60_000) },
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
