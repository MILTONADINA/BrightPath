import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SupabaseStrategy } from './supabase.strategy';
import { PrismaService } from '../prisma/prisma.service';

/**
 * C21 / AUTH-048 (H1): a suspended, archived, disabled or deprovisioned
 * principal holding a still-valid provider token must not be served, and a
 * locked account must not unlock itself merely by presenting a token inside
 * the tenant's lockout window. The automatic unlock after the tenant's
 * `lockout_duration_minutes` is the documented design (feature-05 O-05-3:
 * "BFF-native lockout ... with automatic unlock"), so it is pinned, not removed.
 */
describe('SupabaseStrategy account state (AUTH-048)', () => {
  let strategy: SupabaseStrategy;
  const prisma = {
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
    profiles: { findUnique: jest.fn(), updateMany: jest.fn() },
    tenants: { findUnique: jest.fn() },
    access_grants: { findMany: jest.fn() },
    access_grant_revocations: { findMany: jest.fn() },
    tenant_security_settings: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn(), findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    public_users: { findFirst: jest.fn() },
    user_sessions: {
      findMany: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const token = {
    sub: 'u-h1',
    email: 'h1@example.test',
    role: 'authenticated',
  };
  const profile = (status: string, minutesAgo = 1) => ({
    tenant_id: 'tenant-1',
    organization_id: null,
    status,
    must_change_password: false,
    updated_at: new Date(Date.now() - minutesAgo * 60_000),
  });

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = 'test-secret';
    process.env.SUPABASE_URL = 'https://test-project.supabase.co';
    const moduleRef = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    strategy = moduleRef.get(SupabaseStrategy);
    jest.clearAllMocks();
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.$queryRaw.mockResolvedValue([]);
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
    prisma.profiles.updateMany.mockResolvedValue({ count: 1 });
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
    prisma.access_grants.findMany.mockResolvedValue([]);
    prisma.access_grant_revocations.findMany.mockResolvedValue([]);
    // A tenant policy of 60 minutes, so the window is the tenant's, not 30.
    prisma.tenant_security_settings.findUnique.mockResolvedValue({
      require_mfa: false,
      max_login_attempts: 5,
      lockout_duration_minutes: 60,
    });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', tenant_id: 'tenant-1', organization_id: 'school-a' },
    ]);
    prisma.user_roles.findFirst.mockResolvedValue(null);
    prisma.organizations.findFirst.mockResolvedValue(null);
    prisma.public_users.findFirst.mockResolvedValue({
      status: 'active',
      deleted_at: null,
      tenant_id: 'tenant-1',
    });
    prisma.user_sessions.findMany.mockResolvedValue([]);
    prisma.user_sessions.updateMany.mockResolvedValue({ count: 0 });
    prisma.user_sessions.findFirst.mockResolvedValue(null);
    prisma.user_sessions.create.mockResolvedValue({});
    prisma.user_sessions.upsert.mockResolvedValue({});
  });

  it.each(['suspended', 'archived', 'disabled'])(
    'AUTH-048: a %s principal with a valid token gets 401 "Account is not active"',
    async (status) => {
      prisma.profiles.findUnique.mockResolvedValue(profile(status));
      const attempt = strategy.validate(token);
      await expect(attempt).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(strategy.validate(token)).rejects.toThrow(
        /Account is not active/,
      );
      // No session is recorded for a principal that is refused.
      expect(prisma.user_sessions.upsert).not.toHaveBeenCalled();
      expect(prisma.user_sessions.create).not.toHaveBeenCalled();
    },
  );

  it('AUTH-048: a deprovisioned (DELETE /users/:id) principal gets 401', async () => {
    // deprovisionProfile never hard-deletes: it archives the profile
    // (users-deprovision.helper.ts), which is the "deleted" state here.
    prisma.profiles.findUnique.mockResolvedValue({
      ...profile('archived'),
      tenant_id: null,
    });
    prisma.user_roles.findMany.mockResolvedValue([]);
    await expect(strategy.validate(token)).rejects.toThrow(
      /Account is not active/,
    );
  });

  it('AUTH-048: a profile read failure fails closed with 401', async () => {
    prisma.profiles.findUnique.mockRejectedValue(new Error('db down'));
    await expect(strategy.validate(token)).rejects.toThrow(
      /Unable to verify account/,
    );
  });

  it('AUTH-048: a locked account inside the tenant window stays locked and is not unlocked by presenting a token', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profile('locked', 45));
    await expect(strategy.validate(token)).rejects.toThrow(/Account is locked/);
    expect(prisma.profiles.updateMany).not.toHaveBeenCalled();
  });

  it('AUTH-048: the documented auto-unlock happens only after the tenant window, as a compare-and-set on the observed lock', async () => {
    const locked = profile('locked', 61);
    prisma.profiles.findUnique.mockResolvedValue(locked);
    const result = await strategy.validate(token);
    expect(result.userId).toBe('u-h1');
    expect(prisma.profiles.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.profiles.updateMany).toHaveBeenCalledWith({
      data: { status: 'active' },
      where: expect.objectContaining({
        id: 'u-h1',
        tenant_id: 'tenant-1',
        status: 'locked',
        updated_at: {
          gte: locked.updated_at,
          lt: new Date(locked.updated_at.getTime() + 1),
        },
      }),
    });
  });

  it('AUTH-048: an unlock that loses the compare-and-set does not serve the request', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profile('locked', 61));
    prisma.profiles.updateMany.mockResolvedValue({ count: 0 });
    await expect(strategy.validate(token)).rejects.toThrow(
      /Account lock changed/,
    );
  });

  it('AUTH-048: an active principal is still served (control)', async () => {
    prisma.profiles.findUnique.mockResolvedValue(profile('active'));
    const result = await strategy.validate(token);
    expect(result.tenant_id).toBe('tenant-1');
  });
});
