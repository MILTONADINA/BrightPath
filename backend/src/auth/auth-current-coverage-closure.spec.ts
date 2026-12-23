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

    // INV-AUTHZ-351: the token is refused before any session store is read,
    // so there is no store failure left to sanitize.
    it.each([
      'impersonation_invalid',
      'impersonation_123e4567-e89b-42d3-a456-426614174000',
      '',
    ])('refuses the impersonation token "%s" unread', async (token) => {
      const prisma = buildPrisma();
      prisma.$queryRaw.mockResolvedValue([{ has_verified_factor: false }]);
      const strategy = new SupabaseStrategy(prisma as never);

      await expect(
        strategy.validate(
          {
            headers: { 'x-impersonation-token': token },
            originalUrl: '/api/v1/students',
          } as never,
          payload,
        ),
      ).rejects.toMatchObject({ status: 403 });
      // The one raw read is the account's own assurance (SEC-005).
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });
});
