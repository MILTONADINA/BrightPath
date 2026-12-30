import {
  ExecutionContext,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import jwt from 'jsonwebtoken';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES } from './app-roles';
import { RolesGuard } from './roles.guard';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { RecentReauthGuard } from './recent-reauth.guard';
import { SupabaseStrategy } from './supabase.strategy';
import { ImpersonationService } from './impersonation.service';
import {
  AuthHookSecretGuard,
  AUTH_HOOK_SECRET_ENV,
} from './auth-hook-secret.guard';
import { AuthHookCallbackContractGuard } from './auth-hook-callback-contract.helper';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import { localPresenceGrantsNothing } from '../common/graph-security-principal-threat-policy-helper';

const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SCHOOL_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function rolesGuard(
  rows: Array<{ role: string; organization_id: string | null }>,
) {
  const reads = requestSnapshotReads();
  const prisma = {
    ...reads,
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(rows.map((r) => ({ ...r, tenant_id: 'tenant-1' }))),
      findFirst: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
    organizations: {
      ...reads.organizations,
      findMany: jest.fn(({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(where.id.in.map((id) => ({ id }))),
      ),
    },
    schools: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const reflector = {
    getAllAndOverride: jest.fn((key: string) =>
      key === SKIP_ROLES_KEY || key === IS_PUBLIC_KEY
        ? undefined
        : key === 'roles'
          ? [APP_ROLES.ADMIN]
          : undefined,
    ),
  } as unknown as Reflector;
  return {
    prisma,
    guard: new RolesGuard(reflector, prisma as unknown as PrismaService),
  };
}

function adminContext(
  organizationId: string,
  extra: Record<string, unknown> = {},
) {
  const request = {
    user: { sub: 'admin-1', tenant_id: 'tenant-1', roles: ['admin'] },
    headers: { 'x-nav-visible': 'admin.staff' },
    params: {},
    query: { organization_id: organizationId, signature: 'valid' },
    body: {},
    ...extra,
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('feature 82 user-story row proofs', () => {
  it('BP-BLUEPRINT-0418-001 US-82.2 valid transport, row policy and signed URL do not authorize a principal lacking the school grant; denial is logged without the resource id', async () => {
    const { guard, prisma } = rolesGuard([
      { role: 'admin', organization_id: SCHOOL_B },
    ]);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    try {
      await expect(
        guard.canActivate(adminContext(SCHOOL_A)),
      ).rejects.toMatchObject({
        status: 404,
      });
      // NestJS predicates the live tenant explicitly on the role read.
      expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'admin-1', tenant_id: 'tenant-1' },
        }),
      );
      const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
      expect(logged.length).toBeGreaterThan(0);
      expect(logged).not.toContain(SCHOOL_A);
      expect(logged).not.toContain(SCHOOL_B);
    } finally {
      warn.mockRestore();
    }
    // The same principal WITH the school grant is admitted: the denial above
    // is the live grant, not the transport or signed URL.
    const granted = rolesGuard([{ role: 'admin', organization_id: SCHOOL_A }]);
    await expect(
      granted.guard.canActivate(adminContext(SCHOOL_A)),
    ).resolves.toBe(true);
  });

  it('BP-BLUEPRINT-0419-001 US-82.3 a local biometric unlock never satisfies server MFA or elevation, an expired elevation denies with the typed re-authentication code and session A never inherits session B freshness', async () => {
    const secret = 'f82-mfa';
    const oldSecret = process.env.SUPABASE_JWT_SECRET;
    const oldUrl = process.env.SUPABASE_URL;
    process.env.SUPABASE_JWT_SECRET = secret;
    process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
    process.env.SUPABASE_URL = 'https://brightpath-test.supabase.co';
    const token = jwt.sign(
      {
        sub: 'user-1',
        role: 'authenticated',
        aud: 'authenticated',
        iss: 'https://brightpath-test.supabase.co/auth/v1',
        session_id: 'session-A',
      },
      secret,
      { algorithm: 'HS256', expiresIn: '1h' },
    );
    const mfa = new MfaPolicyGuard(
      {
        getAllAndOverride: jest.fn().mockReturnValue(false),
      } as unknown as Reflector,
      {
        ...requestSnapshotReads({ requireMfa: true }),
        user_mfa: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'f-1',
            verified_at: new Date('2026-01-01T00:00:00.000Z'),
          }),
        },
        $queryRaw: jest.fn().mockResolvedValue([]),
      } as unknown as PrismaService,
    );
    try {
      await expect(
        mfa.canActivate({
          switchToHttp: () => ({
            getRequest: () => ({
              headers: {
                authorization: `Bearer ${token}`,
                'x-local-biometric': 'success',
              },
              body: { biometricVerified: true, mfaSatisfied: true },
            }),
          }),
          getHandler: () => undefined,
          getClass: () => undefined,
        } as unknown as ExecutionContext),
      ).rejects.toMatchObject({ status: 403 });
    } finally {
      if (oldSecret === undefined) delete process.env.SUPABASE_JWT_SECRET;
      else process.env.SUPABASE_JWT_SECRET = oldSecret;
      if (oldUrl === undefined) delete process.env.SUPABASE_URL;
      else process.env.SUPABASE_URL = oldUrl;
    }

    const now = Date.now();
    const findFirst = jest.fn(({ where }: { where: { session_id: string } }) =>
      Promise.resolve({
        authenticated_at: new Date(
          where.session_id === 'session-B'
            ? now - 5_000
            : now - 24 * 60 * 60_000,
        ),
        method: 'password',
      }),
    );
    const reauth = new RecentReauthGuard({
      session_reauth_proofs: { findFirst },
    } as unknown as PrismaService);
    const ctx = (sessionId: string) =>
      ({
        // Nest always names the controller and handler; the guard routes on both.
        getClass: () => ({ name: 'ReauthProbeController' }),
        getHandler: () => ({ name: 'probe' }),
        switchToHttp: () => ({
          getRequest: () => ({
            headers: { 'x-local-biometric': 'success' },
            body: { biometricVerified: true },
            user: { sub: 'staff-1', tenant_id: 'tenant-1', sessionId },
          }),
        }),
      }) as never;
    expect(localPresenceGrantsNothing('SUCCESS').serverElevation).toBe(false);
    await expect(reauth.canActivate(ctx('session-A'))).rejects.toMatchObject({
      status: 403,
      response: {
        code: 'AUTH.REAUTH.REQUIRED',
        details: { stepUp: 'REAUTH_REQUIRED' },
      },
    });
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ session_id: 'session-A' }),
      }),
    );
    await expect(reauth.canActivate(ctx('session-B'))).resolves.toBe(true);
  });

  it('BP-BLUEPRINT-0420-001 US-82.4 revoking the exact leaf grant denies the next direct handler call whatever the cached rank, and another school role is not unioned in', async () => {
    const before = rolesGuard([{ role: 'admin', organization_id: SCHOOL_A }]);
    await expect(
      before.guard.canActivate(adminContext(SCHOOL_A)),
    ).resolves.toBe(true);

    const revoked = rolesGuard([
      { role: 'teacher', organization_id: SCHOOL_B },
    ]);
    await expect(
      revoked.guard.canActivate(adminContext(SCHOOL_A)),
    ).rejects.toMatchObject({
      status: 403,
    });
    const otherSchool = rolesGuard([
      { role: 'admin', organization_id: SCHOOL_B },
    ]);
    await expect(
      otherSchool.guard.canActivate(adminContext(SCHOOL_A)),
    ).rejects.toMatchObject({
      status: 404,
    });
    // Each call re-reads durable role rows (no cross-request cache).
    expect(revoked.prisma.user_roles.findMany).toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0421-001 US-82.5 an expired support elevation and an unauthenticated provider callback each fail their own contract, and an elevation is always created with a capped expiry', async () => {
    const prisma: Record<string, jest.Mock> = {
      $queryRaw: jest.fn().mockResolvedValueOnce([
        {
          started_at: new Date(Date.now() - 61 * 60_000),
          expires_at: new Date(Date.now() - 60_000),
          ended_at: null,
        },
      ]),
      $executeRaw: jest.fn(),
    };
    const service = new ImpersonationService(
      prisma as unknown as PrismaService,
    );
    await expect(
      service.logImpersonationAction('session-1', 'admin-1', 'tenant-1', {
        action: 'view.profile',
      }),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: 'AUTH.SUPPORT_ELEVATION.EXPIRED' },
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();

    const startPrisma: Record<string, unknown> = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ role: 'admin', organization_id: null }])
        .mockResolvedValueOnce([{ role: 'teacher' }])
        .mockResolvedValueOnce([{ id: 'session-82' }]),
      $executeRaw: jest.fn(),
      profiles: {
        findFirst: jest.fn().mockResolvedValue({
          tenant_id: 'tenant-1',
          organization_id: 'school-a',
          school_id: 'school-a',
        }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
      },
    };
    const starter = new ImpersonationService(
      startPrisma as unknown as PrismaService,
    );
    jest
      .spyOn((starter as unknown as { logger: Logger }).logger, 'warn')
      .mockImplementation();
    const started = (await starter.startImpersonation('user-1', 'tenant-1', {
      targetUserId: 'target-1',
      reason: 'debugging',
    })) as { session: { started_at: Date; expires_at: Date | null } };
    expect(started.session.expires_at).toBeInstanceOf(Date);
    expect(
      (started.session.expires_at as Date).getTime() -
        started.session.started_at.getTime(),
    ).toBeLessThanOrEqual(60 * 60_000);

    const previous = process.env[AUTH_HOOK_SECRET_ENV];
    process.env[AUTH_HOOK_SECRET_ENV] = 'f82-secret';
    try {
      const unauth = {
        switchToHttp: () => ({
          getRequest: () => ({
            headers: {
              'webhook-id': 'msg_1',
              'webhook-timestamp': String(Math.floor(Date.now() / 1000)),
            },
            body: {
              user_id: '7d0f5c1e-4b8a-4f3e-9c2d-1a2b3c4d5e6f',
              success: false,
            },
          }),
        }),
      } as unknown as ExecutionContext;
      expect(() => new AuthHookSecretGuard().canActivate(unauth)).toThrow(
        UnauthorizedException,
      );
      let contractError: unknown;
      try {
        new AuthHookCallbackContractGuard().canActivate(unauth);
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
    } finally {
      if (previous === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
      else process.env[AUTH_HOOK_SECRET_ENV] = previous;
    }
  });

  it('BP-NATIVE-LOCAL-AUTH-001 US-82.6 local presence, device risk, certificate and store metadata on a provider token manufacture no role, factor, elevation or availability', async () => {
    process.env.SUPABASE_JWT_SECRET = 'f82-test';
    process.env.AUTH_JWKS_VALIDATION = 'dual'; // F4: explicit legacy HS256 opt-in
    process.env.SUPABASE_URL = 'https://test-project.supabase.co';
    const prisma = {
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
      profiles: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ tenant_id: 'tenant-1', status: 'active' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ status: 'active', is_active: true }),
      },
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
      tenant_security_settings: { findUnique: jest.fn() },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      organizations: { findFirst: jest.fn().mockResolvedValue(null) },
      public_users: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'active',
          deleted_at: null,
          tenant_id: 'tenant-1',
        }),
      },
      user_sessions: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
        upsert: jest.fn().mockResolvedValue({}),
      },
    };
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
    const module = await Test.createTestingModule({
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const strategy = module.get(SupabaseStrategy);
    const password = { method: 'password', timestamp: 1_786_729_200 };
    const result = await strategy.validate({
      sub: 'native-user',
      email: 'native@example.com',
      role: 'authenticated',
      iat: 1_786_729_200,
      aal: 'aal2',
      amr: [
        password,
        { method: 'biometric', timestamp: 1_786_729_201 },
        'face_id',
      ],
      app_metadata: {
        provider: 'email',
        roles: ['platform_admin'],
        device_risk: 'low',
        mfa: true,
        elevated: true,
        store: 'sideload',
      },
      user_metadata: {
        name: 'Native',
        biometric: 'SUCCESS',
        rooted: false,
        role: 'owner',
      },
    });
    expect(result.amr).toEqual([password]);
    expect(result.appMetadata).toEqual({ provider: 'email' });
    expect(result.userMetadata).toEqual({ name: 'Native' });
    expect(result.role).toBe('authenticated');
    expect(result).not.toHaveProperty('aal');
    expect(result).not.toHaveProperty('mfa');
    // Every non-success local state yields provider re-auth and unlocks nothing.
    for (const state of [
      'CANCELLED',
      'FAILED',
      'LOCKED_OUT',
      'UNAVAILABLE',
      'FACTOR_CHANGED',
    ] as const) {
      expect(localPresenceGrantsNothing(state)).toMatchObject({
        fallback: 'PROVIDER_BACKED_REAUTH',
        serverMfa: false,
        serverElevation: false,
        liveAuthorization: false,
      });
    }
  });
});
