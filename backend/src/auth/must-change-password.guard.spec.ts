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
import * as bearer from './supabase-token-verification.helper';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';

describe('MustChangePasswordGuard', () => {
  // FR-014: the flag is read from the request's ONE snapshot of live state
  // (profiles.must_change_password), built from the verified bearer or the
  // authenticated principal; a cached request.user field is never an input.
  let guard: MustChangePasswordGuard;
  let reflector: Reflector;
  let prisma: ReturnType<typeof requestSnapshotReads>;

  const flagged = (mustChangePassword: boolean) =>
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: null,
      status: 'active',
      updated_at: new Date('2026-01-01T00:00:00Z'),
      must_change_password: mustChangePassword,
    });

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
    prisma = requestSnapshotReads();
    guard = new MustChangePasswordGuard(reflector, prisma as never);
    jest.spyOn(bearer, 'verifyRequestBearer').mockResolvedValue({
      status: 'verified',
      payload: { sub: 'flagged-user', role: 'authenticated' } as never,
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('403s a flagged user on a normal endpoint (global-guard path, no req.user)', async () => {
    flagged(true);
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
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'flagged-user' } }),
    );
  });

  it('ALLOWS a flagged user on the @AllowPasswordChange() endpoint (no lockout)', async () => {
    flagged(true);
    await expect(
      guard.canActivate(context({ allow: true, authHeader: 'Bearer x' })),
    ).resolves.toBe(true);
    // allowlist short-circuits before any DB lookup
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('does NOT affect a normal (unflagged) user', async () => {
    flagged(false);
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
      .spyOn(bearer, 'verifyRequestBearer')
      .mockResolvedValueOnce({ status: 'absent' });
    prisma.profiles.findUnique.mockRejectedValue(new Error('database down'));

    await expect(guard.canActivate(context())).resolves.toBe(true);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  it('refuses (401) a bearer that cannot be verified instead of skipping the policy', async () => {
    jest
      .spyOn(bearer, 'verifyRequestBearer')
      .mockResolvedValueOnce({ status: 'unverifiable' });

    await expect(
      guard.canActivate(context({ authHeader: 'Bearer invalid' })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
  });

  // FR-014: an authenticated req.user (no bearer) identifies the subject only;
  // its cached mustChangePassword field is not an input, the live flag is.
  it('403s via the req.user fast path when populated', async () => {
    jest
      .spyOn(bearer, 'verifyRequestBearer')
      .mockResolvedValue({ status: 'absent' });
    flagged(true);
    await expect(
      guard.canActivate(
        context({ user: { sub: 'u1', mustChangePassword: false } }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1' } }),
    );
  });

  it('allows an unflagged req.user principal on one live profile read, ignoring the cached claim', async () => {
    jest
      .spyOn(bearer, 'verifyRequestBearer')
      .mockResolvedValue({ status: 'absent' });
    flagged(false);
    await expect(
      guard.canActivate(
        context({
          user: { sub: 'unflagged-fast-user', mustChangePassword: true },
        }),
      ),
    ).resolves.toBe(true);
    // One live read of the subject's own profile, never a second one.
    expect(prisma.profiles.findUnique).toHaveBeenCalledTimes(1);
    expect(prisma.profiles.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'unflagged-fast-user' } }),
    );
  });

  it('lets @Public() routes through', async () => {
    await expect(guard.canActivate(context({ isPublic: true }))).resolves.toBe(
      true,
    );
  });
});
