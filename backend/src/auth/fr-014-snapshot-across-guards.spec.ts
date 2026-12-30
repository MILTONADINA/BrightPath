import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { AuthorizationSnapshotService } from '../auth-ceremonies/authorization-snapshot.service';
import { ROLES_KEY } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { SupabaseStrategy } from './supabase.strategy';
import {
  type RequestAuthorizationSnapshot,
  requestAuthorizationSnapshot,
} from './request-authorization-snapshot.helper';

// FR-014 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022): every authorization
// decision after authentication reads ONE immutable per-request snapshot of
// live user, tenant, leaf school, role, subscription, MFA and revocation
// state. Written, not run, by this coder (owner order 2026-11-10).

const TENANT = '10000000-0000-4000-8000-000000000014';
const SCHOOL = '20000000-0000-4000-8000-000000000014';
const ALICE = '30000000-0000-4000-8000-0000000014a1';
const BOB = '30000000-0000-4000-8000-0000000014b1';

interface World {
  profile: Record<string, unknown> | null;
  tenant: Record<string, unknown> | null;
  roles: Array<{
    role: string;
    tenant_id: string | null;
    organization_id: string | null;
  }>;
  requireMfa: boolean;
  sessions: Array<{
    session_token: string;
    is_active: boolean;
    ended_at: Date | null;
  }>;
  failProfiles?: boolean;
}

function world(over: Partial<World> = {}) {
  const state: World = {
    profile: {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      status: 'active',
      updated_at: new Date('2026-11-01T00:00:00Z'),
      must_change_password: false,
    },
    tenant: {
      status: 'active',
      is_active: true,
      subscription_status: 'active',
    },
    roles: [{ role: 'teacher', tenant_id: TENANT, organization_id: SCHOOL }],
    requireMfa: false,
    sessions: [],
    ...over,
  };
  const calls: string[] = [];
  const seen = <T>(name: string, value: () => T) =>
    jest.fn(async () => {
      calls.push(name);
      return value();
    });
  const prisma = {
    profiles: {
      findUnique: jest.fn(async () => {
        calls.push('profiles.findUnique');
        if (state.failProfiles) throw new Error('connection reset');
        return state.profile;
      }),
      updateMany: seen('profiles.updateMany', () => ({ count: 1 })),
    },
    tenants: {
      findUnique: seen('tenants.findUnique', () => state.tenant),
      findFirst: seen('tenants.findFirst', () => state.tenant),
    },
    user_roles: {
      findMany: seen('user_roles.findMany', () => state.roles),
      findFirst: seen('user_roles.findFirst', () => state.roles[0] ?? null),
    },
    organizations: {
      findFirst: seen('organizations.findFirst', () => ({
        id: SCHOOL,
        type: 'school',
        is_active: true,
      })),
      findMany: seen('organizations.findMany', () => []),
    },
    schools: { findMany: seen('schools.findMany', () => []) },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_security_settings: {
      findUnique: seen('tenant_security_settings.findUnique', () => ({
        require_mfa: state.requireMfa,
      })),
    },
    user_mfa: { findFirst: seen('user_mfa.findFirst', () => null) },
    user_sessions: {
      findMany: seen('user_sessions.findMany', () => state.sessions),
      findFirst: seen('user_sessions.findFirst', () => null),
      upsert: seen('user_sessions.upsert', () => ({})),
      updateMany: seen('user_sessions.updateMany', () => ({ count: 0 })),
      create: seen('user_sessions.create', () => ({})),
    },
    public_users: {
      findFirst: seen('public_users.findFirst', () => ({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      })),
    },
    // US-05.4 (bc707a4da): session elevation is read from auth_mfa_elevations
    // by raw SQL; no row means no elevation (aal1).
    $queryRaw: seen('auth_mfa_elevations.$queryRaw', () => []),
  };
  return { state, calls, prisma: prisma as unknown as PrismaService };
}

function request(sub = ALICE, extra: Record<string, unknown> = {}) {
  return {
    headers: {},
    params: {},
    query: {},
    body: {},
    originalUrl: '/api/students',
    user: {
      sub,
      userId: sub,
      sessionId: 'session-1',
      iat: 1_800_000_000,
      ...extra,
    },
  };
}

const handler = () => undefined;
Reflect.defineMetadata(ROLES_KEY, ['teacher'], handler);
class Route {}

function ctx(req: object): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => Route,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
  } as unknown as ExecutionContext;
}

function payload(sub = ALICE) {
  return {
    sub,
    role: 'authenticated',
    email: 'alice@school.example',
    session_id: 'session-1',
    iat: 1_800_000_000,
    exp: 1_900_000_000,
    // A token role label: must never become authority.
    app_metadata: { role: 'platform_admin', roles: ['admin'] },
  };
}

/** The real global-then-controller chain on one request object. */
async function chain(prisma: PrismaService, req: ReturnType<typeof request>) {
  const reflector = new Reflector();
  await new MustChangePasswordGuard(reflector, prisma).canActivate(ctx(req));
  await new MfaPolicyGuard(reflector, prisma).canActivate(ctx(req));
  const principal = await new SupabaseStrategy(prisma).validate(
    req as never,
    payload(req.user.sub),
  );
  Object.assign(req.user, principal);
  return new RolesGuard(reflector, prisma).canActivate(ctx(req));
}

async function settle(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
    return 'allowed';
  } catch (e) {
    return e;
  }
}

describe('FR-014 one authorization snapshot across the guard chain', () => {
  const saved = { ...process.env };
  beforeAll(() => {
    process.env.SUPABASE_URL = 'https://fr014.supabase.co';
    process.env.SUPABASE_JWT_SECRET = 'fr-014-test-secret';
  });
  afterAll(() => {
    process.env = saved;
  });

  it('builds exactly one snapshot per request and every guard reads that object', async () => {
    const { prisma, calls } = world();
    const req = request();
    await expect(chain(prisma, req)).resolves.toBe(true);
    // Live state is read once, not once per guard.
    expect(calls.filter((c) => c === 'profiles.findUnique')).toHaveLength(1);
    expect(calls.filter((c) => c === 'user_roles.findMany')).toHaveLength(1);
    expect(calls.filter((c) => c === 'tenants.findUnique')).toHaveLength(1);
    expect(calls).not.toContain('user_roles.findFirst');
    const taken = readSnapshot(req);
    expect(taken).toBeDefined();
    // A second build attempt returns the same object.
    await expect(requestAuthorizationSnapshot(prisma, req)).resolves.toBe(
      taken,
    );
    // Feature-05 controllers reuse it rather than taking another.
    await expect(
      new AuthorizationSnapshotService(prisma).forRequest(req, {
        subjectId: ALICE,
        assurance: 'aal2',
        leafSchoolId: null,
      }),
    ).resolves.toBe(taken);
    expect((taken as RequestAuthorizationSnapshot).leafSchoolId).toBe(SCHOOL);
    expect((taken as RequestAuthorizationSnapshot).assurance).toBe('aal1');
  });

  it('is deep-frozen: no field, role row or MFA section can change after it is taken', async () => {
    const { prisma } = world();
    const req = request();
    const s = (await requestAuthorizationSnapshot(
      prisma,
      req,
    )) as RequestAuthorizationSnapshot;
    for (const part of [
      s,
      s.profile,
      s.tenantState,
      s.roleRows,
      s.roleRows[0],
      s.mfa,
    ]) {
      expect(Object.isFrozen(part)).toBe(true);
    }
    expect(() => {
      (s.profile as { mustChangePassword: boolean }).mustChangePassword = true;
    }).toThrow(TypeError);
    expect(() => {
      (s.roleRows as unknown as unknown[]).push({
        role: 'admin',
        organization_id: null,
      });
    }).toThrow(TypeError);
    expect(
      (s.capabilities as unknown as { add?: unknown }).add,
    ).toBeUndefined();
  });

  it('a later live change in the same request is not seen: guards decide on one state', async () => {
    const { prisma, state } = world();
    const req = request();
    await requestAuthorizationSnapshot(prisma, req);
    // Suspension and role removal land after the snapshot was taken.
    state.profile = { ...(state.profile as object), status: 'suspended' };
    state.roles = [];
    await expect(chain(prisma, req)).resolves.toBe(true);
  });

  it('a suspension taken into the snapshot is seen by the strategy and by RolesGuard alike', async () => {
    const { prisma } = world({
      profile: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'suspended',
        updated_at: null,
        must_change_password: false,
      },
    });
    const req = request();
    const reflector = new Reflector();
    await expect(
      new MustChangePasswordGuard(reflector, prisma).canActivate(ctx(req)),
    ).resolves.toBe(true);
    await expect(
      new SupabaseStrategy(prisma).validate(req as never, payload()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      new RolesGuard(reflector, prisma).canActivate(ctx(req)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('INV-AUTHZ-195: a compromised account (feature-21 state) is refused by the strategy and by RolesGuard exactly like a suspended one', async () => {
    for (const status of ['compromised', 'suspended']) {
      const { prisma } = world({
        profile: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status,
          updated_at: null,
          must_change_password: false,
        },
      });
      const req = request();
      const reflector = new Reflector();
      await expect(
        new SupabaseStrategy(prisma).validate(req as never, payload()),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(
        new RolesGuard(reflector, prisma).canActivate(ctx(req)),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });

  it('a revoked session and an inactive tenant are seen by every authority guard', async () => {
    for (const over of [
      {
        sessions: [
          {
            session_token: 'session-1',
            is_active: false,
            ended_at: new Date(),
          },
        ],
      },
      {
        tenant: {
          status: 'terminated',
          is_active: false,
          subscription_status: 'active',
        },
      },
    ]) {
      const { prisma } = world(over);
      const req = request();
      await expect(
        new SupabaseStrategy(prisma).validate(req as never, payload()),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(
        new RolesGuard(new Reflector(), prisma).canActivate(ctx(req)),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      const s = readSnapshot(req) as RequestAuthorizationSnapshot;
      expect(s.sessionRevoked || s.tenantState?.inactive).toBe(true);
    }
  });

  it('ignores a role label in the token: no live role row means no access', async () => {
    const { prisma, calls } = world({ roles: [] });
    const req = request(ALICE, {
      role: 'admin',
      appMetadata: { role: 'platform_admin' },
    });
    const denied = await settle(chain(prisma, req));
    expect(denied).toBeInstanceOf(ForbiddenException);
    expect((denied as ForbiddenException).message).toBe(
      'No roles assigned to this user',
    );
    expect(calls.filter((c) => c === 'user_roles.findMany')).toHaveLength(1);
    expect(
      (prisma.user_roles.findMany as jest.Mock).mock.calls[0][0],
    ).toMatchObject({
      where: { user_id: ALICE, tenant_id: TENANT },
    });
  });

  it('decides mandatory MFA from the snapshot and keeps assurance at aal1 without a session proof', async () => {
    const { prisma } = world({ requireMfa: true });
    const req = request();
    const denied = await settle(
      new MfaPolicyGuard(new Reflector(), prisma).canActivate(ctx(req)),
    );
    expect(denied).toBeInstanceOf(ForbiddenException);
    expect((denied as ForbiddenException).getResponse()).toMatchObject({
      code: 'MFA_REQUIRED',
    });
    expect((readSnapshot(req) as RequestAuthorizationSnapshot).assurance).toBe(
      'aal1',
    );
  });

  it('fails closed when the snapshot cannot be taken', async () => {
    const reflector = new Reflector();
    const mk = () => world({ failProfiles: true }).prisma;
    const mustChange = await settle(
      new MustChangePasswordGuard(reflector, mk()).canActivate(ctx(request())),
    );
    const mfa = await settle(
      new MfaPolicyGuard(reflector, mk()).canActivate(ctx(request())),
    );
    const roles = await settle(
      new RolesGuard(reflector, mk()).canActivate(ctx(request())),
    );
    expect(mustChange).toBeInstanceOf(ServiceUnavailableException);
    expect(
      (mustChange as ServiceUnavailableException).getResponse(),
    ).toMatchObject({ code: 'PASSWORD_POLICY_UNAVAILABLE' });
    expect(mfa).toBeInstanceOf(ServiceUnavailableException);
    expect((mfa as ServiceUnavailableException).getResponse()).toMatchObject({
      code: 'MFA_POLICY_UNAVAILABLE',
    });
    expect(roles).toBeInstanceOf(ServiceUnavailableException);
    await expect(
      new SupabaseStrategy(mk()).validate(request() as never, payload()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('refuses a snapshot taken for a different subject instead of rebuilding it', async () => {
    const { prisma } = world();
    const req = request(ALICE);
    await requestAuthorizationSnapshot(prisma, req);
    req.user.sub = BOB;
    req.user.userId = BOB;
    await expect(
      new RolesGuard(new Reflector(), prisma).canActivate(ctx(req)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
