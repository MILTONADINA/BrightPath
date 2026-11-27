import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseStrategy } from '../supabase.strategy';
import {
  decideCredentialChannel,
  deriveCredentialChannel,
} from './credential-channel';

const USER = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';

describe('US-42.2 native Bearer yields only current application authority', () => {
  const prisma = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn(),
    profiles: { findUnique: jest.fn(), updateMany: jest.fn() },
    tenants: { findUnique: jest.fn() },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: { findUnique: jest.fn() },
    // FR-014: the request snapshot also reads live role rows, leaf school and
    // the public user.
    user_roles: { findMany: jest.fn().mockResolvedValue([]) },
    organizations: { findFirst: jest.fn().mockResolvedValue(null) },
    public_users: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ status: 'active', deleted_at: null }),
    },
    user_sessions: {
      findMany: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  let strategy: SupabaseStrategy;

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = 'test-secret';
    process.env.SUPABASE_URL = 'https://test-project.supabase.co';
    const module = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    strategy = module.get(SupabaseStrategy);
    jest.clearAllMocks();
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      status: 'active',
    });
    prisma.tenants.findUnique.mockResolvedValue({
      status: 'active',
      is_active: true,
    });
  });

  it('a correctly signed but revoked-session token is denied before tenant resolution', async () => {
    prisma.user_sessions.findMany.mockResolvedValue([
      { session_token: SESSION, is_active: false, ended_at: new Date() },
    ]);
    await expect(
      strategy.validate({
        sub: USER,
        role: 'authenticated',
        session_id: SESSION,
        iat: 1,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
  });

  it('a valid token still yields only a principal; channel is BEARER and enabled V1 operations refuse it', async () => {
    prisma.user_sessions.findMany.mockResolvedValue([]);
    const principal = await strategy.validate({
      sub: USER,
      role: 'authenticated',
      session_id: SESSION,
      iat: Math.floor(Date.now() / 1000),
    });
    expect(principal.userId).toBe(USER);
    const channel = deriveCredentialChannel({ user: principal });
    expect(channel).toBe('BEARER');
    expect(
      decideCredentialChannel(
        { 'staff.list': ['BFF_SESSION'] },
        'staff.list',
        channel,
      ),
    ).toEqual({ admitted: false, reason: 'CHANNEL_NOT_SERVED' });
  });
});
