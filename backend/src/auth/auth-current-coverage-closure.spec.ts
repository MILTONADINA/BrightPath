import { UnauthorizedException } from '@nestjs/common';
import {
  isMissingColumnError,
  isMissingRelationError,
} from './applied-schema-fallback.helper';
import { SupabaseStrategy } from './supabase.strategy';

describe('auth current canonical coverage closure', () => {
  describe('applied-schema error classification', () => {
    it('rejects primitive and absent errors without fabricating schema drift', () => {
      expect(isMissingRelationError(null)).toBe(false);
      expect(isMissingColumnError('42703')).toBe(false);
    });

    it('recognizes direct Prisma and nested Postgres missing-column codes', () => {
      expect(isMissingColumnError({ code: 'P2022' })).toBe(true);
      expect(isMissingColumnError({ meta: { code: '42703' } })).toBe(true);
    });
  });

  describe('Supabase impersonation failure boundary', () => {
    const payload = {
      sub: 'actor-a',
      email: 'actor@example.test',
      role: 'authenticated',
    };
    let originalJwtSecret: string | undefined;
    let originalSupabaseUrl: string | undefined;

    beforeAll(() => {
      originalJwtSecret = process.env.SUPABASE_JWT_SECRET;
      originalSupabaseUrl = process.env.SUPABASE_URL;
      process.env.SUPABASE_JWT_SECRET = 'test-secret';
      process.env.SUPABASE_URL = 'https://test-project.supabase.co';
    });

    afterAll(() => {
      if (originalJwtSecret === undefined)
        delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = originalJwtSecret;
      if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = originalSupabaseUrl;
    });

    function buildPrisma() {
      return {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({
            tenant_id: 'tenant-a',
            status: 'active',
            must_change_password: false,
          }),
          updateMany: jest.fn(),
        },
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ status: 'active', is_active: true }),
        },
        user_sessions: {
          findMany: jest.fn().mockResolvedValue([]),
          updateMany: jest.fn(),
          create: jest.fn(),
        },
        // FR-014: the request snapshot also reads live role rows, leaf
        // school, public user and tenant MFA policy.
        user_roles: { findMany: jest.fn().mockResolvedValue([]) },
        organizations: { findFirst: jest.fn().mockResolvedValue(null) },
        public_users: {
          findFirst: jest.fn().mockResolvedValue({
            status: 'active',
            deleted_at: null,
            tenant_id: 'tenant-a',
          }),
        },
        access_grants: { findMany: jest.fn().mockResolvedValue([]) },
        access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
        tenant_security_settings: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        $queryRaw: jest.fn(),
        $executeRaw: jest.fn(),
        $transaction: jest.fn(),
      };
    }

    it('preserves an UnauthorizedException from an invalid impersonation token', async () => {
      const strategy = new SupabaseStrategy(buildPrisma() as never);
      await expect(
        strategy.validate(
          {
            headers: { 'x-impersonation-token': 'impersonation_invalid' },
            originalUrl: '/api/v1/students',
          } as never,
          payload,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('sanitizes an unexpected impersonation-store failure', async () => {
      const prisma = buildPrisma();
      // SEC-005 reads provider assurance first. Let it succeed so the fault
      // actually exercises the impersonation-store sanitization boundary.
      prisma.$queryRaw
        .mockResolvedValueOnce([{ has_verified_factor: false }])
        .mockRejectedValueOnce(new Error('database details'));
      const strategy = new SupabaseStrategy(prisma as never);

      await expect(
        strategy.validate(
          {
            headers: {
              'x-impersonation-token':
                'impersonation_123e4567-e89b-42d3-a456-426614174000',
            },
            originalUrl: '/api/v1/students',
          } as never,
          payload,
        ),
      ).rejects.toThrow('Unable to verify impersonation session');
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
      expect(prisma.$queryRaw.mock.calls[0][0]).toEqual(
        expect.objectContaining({
          sql: expect.stringContaining('FROM auth.mfa_factors'),
          values: [payload.sub],
        }),
      );
      expect(prisma.$queryRaw.mock.calls[1][0].join('?')).toContain(
        'FROM impersonation_logs',
      );
    });
  });
});
