import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { AuthHookController } from './auth-hook.controller';
import {
  AuthHookSecretGuard,
  AUTH_HOOK_SECRET_ENV,
  isAuthHookConfigured,
} from './auth-hook-secret.guard';
import { SecurityService } from '../security/security.service';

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
