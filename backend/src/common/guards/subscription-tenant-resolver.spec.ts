import { ServiceUnavailableException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import {
  resolveAuthenticatedPrincipal,
  resolveAuthenticatedTenantId,
  resolveAuthenticatedUserId,
} from './subscription-tenant-resolver';

jest.mock('jsonwebtoken');

/**
 * R15-03 fail-toward-undefined contract. These resolvers feed GLOBAL guards
 * (paywall, throttle, must-change-password), so the only safe answer for an
 * unverifiable principal is `undefined` — never a client-supplied fallback.
 * Every negative case below therefore asserts that NO profile row is read: a
 * tenant resolved from an unverified claim is the cross-tenant paywall bypass
 * this module exists to close.
 *
 * Mocking style mirrors subscription.guard.spec.ts in this directory.
 */
const verify = jwt.verify as unknown as jest.Mock;

describe('subscription-tenant-resolver', () => {
  let prisma: { profiles: { findUnique: jest.Mock } };
  let savedEnv: {
    secret?: string;
    url?: string;
    viteUrl?: string;
  };

  beforeEach(() => {
    jest.clearAllMocks();
    verify.mockReset();
    prisma = { profiles: { findUnique: jest.fn() } };
    savedEnv = {
      secret: process.env.SUPABASE_JWT_SECRET,
      url: process.env.SUPABASE_URL,
      viteUrl: process.env.VITE_SUPABASE_URL,
    };
    process.env.SUPABASE_JWT_SECRET = 'test-secret';
    jest.mocked(jwt.decode).mockReturnValue({
      header: { alg: 'HS256' },
      payload: {},
      signature: '',
    });
    process.env.SUPABASE_URL = 'https://proj.supabase.co';
    delete process.env.VITE_SUPABASE_URL;
  });

  afterEach(() => {
    const restore = (key: string, value?: string) => {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    };
    restore('SUPABASE_JWT_SECRET', savedEnv.secret);
    restore('SUPABASE_URL', savedEnv.url);
    restore('VITE_SUPABASE_URL', savedEnv.viteUrl);
  });

  const asPrisma = () =>
    prisma as unknown as Parameters<typeof resolveAuthenticatedTenantId>[0];

  describe('resolveAuthenticatedTenantId', () => {
    it.each<[string, string | undefined]>([
      ['a missing header', undefined],
      ['a bearer scheme with no token', 'Bearer'],
      ['a non-bearer scheme', 'Basic dXNlcjpwYXNz'],
      ['whitespace only', '   '],
    ])(
      'resolves no tenant for %s and never verifies or reads a profile',
      async (_label, header) => {
        await expect(
          resolveAuthenticatedTenantId(asPrisma(), header),
        ).resolves.toBeUndefined();
        expect(verify).not.toHaveBeenCalled();
        expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      },
    );

    it.each<[string, 'SUPABASE_JWT_SECRET' | 'SUPABASE_URL']>([
      ['the signing secret', 'SUPABASE_JWT_SECRET'],
      ['the project URL', 'SUPABASE_URL'],
    ])(
      'resolves no tenant when %s is not configured, without trusting the claim',
      async (_label, missing) => {
        delete process.env[missing];

        await expect(
          resolveAuthenticatedTenantId(asPrisma(), 'Bearer some.jwt.token'),
        ).resolves.toBeUndefined();
        // An unverifiable token must not be decoded or acted upon.
        expect(verify).not.toHaveBeenCalled();
        expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      },
    );

    it('falls back to VITE_SUPABASE_URL when SUPABASE_URL is unset', async () => {
      delete process.env.SUPABASE_URL;
      process.env.VITE_SUPABASE_URL = 'https://vite-proj.supabase.co/';
      verify.mockReturnValue({ sub: 'user-9', role: 'authenticated' });
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-9' });

      await expect(
        resolveAuthenticatedTenantId(asPrisma(), 'Bearer good.token'),
      ).resolves.toBe('tenant-9');
      // The trailing slash is stripped so the issuer matches Supabase exactly.
      expect(verify).toHaveBeenCalledWith(
        'good.token',
        'test-secret',
        expect.objectContaining({
          algorithms: ['HS256'],
          audience: 'authenticated',
          issuer: 'https://vite-proj.supabase.co/auth/v1',
        }),
      );
    });

    it('resolves no tenant when the signature does not verify', async () => {
      verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      await expect(
        resolveAuthenticatedTenantId(asPrisma(), 'Bearer forged.token'),
      ).resolves.toBeUndefined();
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it.each(['anon', 'service_role', undefined])(
      'resolves no tenant for a verified token whose role is %s',
      async (role) => {
        verify.mockReturnValue({ sub: 'user-1', role });

        await expect(
          resolveAuthenticatedTenantId(asPrisma(), 'Bearer anon.token'),
        ).resolves.toBeUndefined();
        // A non-user token (e.g. the publishable anon key) must never select a
        // tenant whose subscription state is then treated as the caller's.
        expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      },
    );

    it.each<[string, unknown]>([
      ['missing', undefined],
      ['numeric', 12345],
      ['an empty string', ''],
    ])(
      'resolves no tenant when the verified subject is %s',
      async (_label, sub) => {
        verify.mockReturnValue({ sub, role: 'authenticated' });

        await expect(
          resolveAuthenticatedTenantId(asPrisma(), 'Bearer odd.token'),
        ).resolves.toBeUndefined();
        expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      },
    );

    it('resolves the tenant from the profile keyed by the verified subject', async () => {
      verify.mockReturnValue({ sub: 'verified-user', role: 'authenticated' });
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-7' });

      await expect(
        resolveAuthenticatedTenantId(asPrisma(), '  bearer good.token  '),
      ).resolves.toBe('tenant-7');
      // Keyed strictly by the JWT `sub` — no header/query/body input reaches it.
      expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'verified-user' },
        select: { tenant_id: true },
      });
    });

    it('treats a profile with no tenant as no tenant', async () => {
      verify.mockReturnValue({ sub: 'platform-user', role: 'authenticated' });
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      await expect(
        resolveAuthenticatedTenantId(asPrisma(), 'Bearer good.token'),
      ).resolves.toBeUndefined();
    });

    it('raises 503 rather than silently resolving no tenant when the lookup fails', async () => {
      verify.mockReturnValue({ sub: 'verified-user', role: 'authenticated' });
      prisma.profiles.findUnique.mockRejectedValue(new Error('db timeout'));

      // A transient fault must stay distinct from "this user has no tenant",
      // which would silently exempt the caller from the paywall.
      await expect(
        resolveAuthenticatedTenantId(asPrisma(), 'Bearer good.token'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  describe('resolveAuthenticatedPrincipal', () => {
    it.each<[string, string | undefined]>([
      ['a missing header', undefined],
      ['a bearer scheme with no token', 'Bearer'],
      ['a non-bearer scheme', 'Token abc.def'],
    ])('returns no principal for %s', async (_label, header) => {
      expect(await resolveAuthenticatedPrincipal(header)).toBeUndefined();
      expect(verify).not.toHaveBeenCalled();
    });

    it.each<[string, 'SUPABASE_JWT_SECRET' | 'SUPABASE_URL']>([
      ['the signing secret', 'SUPABASE_JWT_SECRET'],
      ['the project URL', 'SUPABASE_URL'],
    ])(
      'returns no principal when %s is not configured',
      async (_label, missing) => {
        delete process.env[missing];

        expect(
          await resolveAuthenticatedPrincipal('Bearer some.jwt.token'),
        ).toBeUndefined();
        expect(verify).not.toHaveBeenCalled();
      },
    );

    it('derives the issuer from VITE_SUPABASE_URL when SUPABASE_URL is unset', async () => {
      delete process.env.SUPABASE_URL;
      process.env.VITE_SUPABASE_URL = 'https://vite-proj.supabase.co';
      verify.mockReturnValue({ sub: 'user-3', role: 'authenticated' });

      expect(await resolveAuthenticatedPrincipal('Bearer good.token')).toEqual({
        userId: 'user-3',
        sessionId: null,
      });
      expect(verify).toHaveBeenCalledWith(
        'good.token',
        'test-secret',
        expect.objectContaining({
          issuer: 'https://vite-proj.supabase.co/auth/v1',
        }),
      );
    });

    it('returns no principal when verification throws', async () => {
      verify.mockImplementation(() => {
        throw new Error('jwt expired');
      });

      expect(
        await resolveAuthenticatedPrincipal('Bearer expired.token'),
      ).toBeUndefined();
    });

    it('returns no principal for a verified non-user role', async () => {
      verify.mockReturnValue({ sub: 'user-1', role: 'anon' });

      expect(
        await resolveAuthenticatedPrincipal('Bearer anon.token'),
      ).toBeUndefined();
    });

    it.each<[string, unknown]>([
      ['missing', undefined],
      ['numeric', 42],
      ['an empty string', ''],
    ])('returns no principal when the subject is %s', async (_label, sub) => {
      verify.mockReturnValue({ sub, role: 'authenticated' });

      expect(
        await resolveAuthenticatedPrincipal('Bearer odd.token'),
      ).toBeUndefined();
    });

    it('returns the session id when the token carries one', async () => {
      verify.mockReturnValue({
        sub: 'user-5',
        role: 'authenticated',
        session_id: 'session-abc',
      });

      expect(await resolveAuthenticatedPrincipal('Bearer good.token')).toEqual({
        userId: 'user-5',
        sessionId: 'session-abc',
      });
    });

    it.each<[string, unknown]>([
      ['absent', undefined],
      ['empty', ''],
      ['not a string', 99],
    ])('normalises a %s session id to null', async (_label, sessionId) => {
      verify.mockReturnValue({
        sub: 'user-5',
        role: 'authenticated',
        session_id: sessionId,
      });

      expect(await resolveAuthenticatedPrincipal('Bearer good.token')).toEqual({
        userId: 'user-5',
        sessionId: null,
      });
    });
  });

  describe('resolveAuthenticatedUserId', () => {
    it('returns the verified subject', async () => {
      verify.mockReturnValue({
        sub: 'user-8',
        role: 'authenticated',
        session_id: 'session-8',
      });

      expect(await resolveAuthenticatedUserId('Bearer good.token')).toBe(
        'user-8',
      );
    });

    it('returns undefined for an unusable bearer so the throttler falls back to IP', async () => {
      verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      expect(
        await resolveAuthenticatedUserId('Bearer forged.token'),
      ).toBeUndefined();
    });
  });
});
