import {
  ExecutionContext,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { ALLOW_PASSWORD_CHANGE_KEY } from './allow-password-change.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import * as resolver from '../common/guards/subscription-tenant-resolver';

describe('MustChangePasswordGuard', () => {
  let guard: MustChangePasswordGuard;
  let reflector: Reflector;
  let prisma: { profiles: { findUnique: jest.Mock } };

  const context = (
    opts: {
      allow?: boolean;
      isPublic?: boolean;
      user?: { sub?: string; mustChangePassword?: boolean };
      authHeader?: string;
    } = {},
  ): ExecutionContext => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockImplementation((key: string) => {
        if (key === ALLOW_PASSWORD_CHANGE_KEY) return opts.allow ?? false;
        if (key === IS_PUBLIC_KEY) return opts.isPublic ?? false;
        return false;
      });
    const request = {
      user: 'user' in opts ? opts.user : undefined,
      headers: opts.authHeader ? { authorization: opts.authHeader } : {},
    };
    return {
      switchToHttp: () => ({ getRequest: () => request }),
      getHandler: () => jest.fn(),
      getClass: () => jest.fn(),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    reflector = new Reflector();
    prisma = { profiles: { findUnique: jest.fn() } };
    guard = new MustChangePasswordGuard(reflector, prisma as never);
    jest.spyOn(resolver, 'resolveAuthenticatedPrincipal').mockResolvedValue({
      status: 'verified',
      userId: 'flagged-user',
      sessionId: null,
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('403s a flagged user on a normal endpoint (global-guard path, no req.user)', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      must_change_password: true,
    });
    await expect(
      guard.canActivate(context({ authHeader: 'Bearer x' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    try {
      await guard.canActivate(context({ authHeader: 'Bearer x' }));
    } catch (e) {
      expect((e as ForbiddenException).getResponse()).toMatchObject({
        code: 'FORCE_PASSWORD_CHANGE',
      });
    }
  });

  it('ALLOWS a flagged user on the @AllowPasswordChange() endpoint (no lockout)', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      must_change_password: true,
    });
    await expect(
      guard.canActivate(context({ allow: true, authHeader: 'Bearer x' })),
    ).resolves.toBe(true);
    // allowlist short-circuits before any DB lookup
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('does NOT affect a normal (unflagged) user', async () => {
    prisma.profiles.findUnique.mockResolvedValue({
      must_change_password: false,
    });
    await expect(
      guard.canActivate(context({ authHeader: 'Bearer x' })),
    ).resolves.toBe(true);
  });

  it('fails closed when the forced-password policy lookup is unavailable', async () => {
    prisma.profiles.findUnique.mockRejectedValue(new Error('database down'));

    await expect(
      guard.canActivate(context({ authHeader: 'Bearer x' })),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('still defers a request with no bearer to SupabaseGuard without a profile lookup', async () => {
    jest
      .spyOn(resolver, 'resolveAuthenticatedPrincipal')
      .mockResolvedValueOnce({ status: 'absent' });
    prisma.profiles.findUnique.mockRejectedValue(new Error('database down'));

    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('refuses (401) a bearer that cannot be verified instead of skipping the policy', async () => {
    jest
      .spyOn(resolver, 'resolveAuthenticatedPrincipal')
      .mockResolvedValueOnce({ status: 'unverifiable' });

    await expect(
      guard.canActivate(context({ authHeader: 'Bearer invalid' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('403s via the req.user fast path when populated', async () => {
    await expect(
      guard.canActivate(
        context({ user: { sub: 'u1', mustChangePassword: true } }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('allows an unflagged req.user fast path without a profile lookup', async () => {
    await expect(
      guard.canActivate(
        context({
          user: { sub: 'unflagged-fast-user', mustChangePassword: false },
        }),
      ),
    ).resolves.toBe(true);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('lets @Public() routes through', async () => {
    await expect(guard.canActivate(context({ isPublic: true }))).resolves.toBe(
      true,
    );
  });
});
