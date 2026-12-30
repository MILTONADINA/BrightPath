import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { assertBearerSessionLiveBeforeScope } from './web-credentials/bearer-pre-scope-revocation.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { MfaPolicyGuard } from './mfa-policy.guard';
import { MustChangePasswordGuard } from './must-change-password.guard';
import { SupabaseStrategy } from './supabase.strategy';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from './role-grants/school-capability.guard';

// SCALE-1 (INV-SCALE-001): the number of Prisma operations ONE signed-in
// FIRST_SCHOOL_PORTAL_V1 request issues through the real guard chain
// (MustChangePasswordGuard -> MfaPolicyGuard -> SupabaseStrategy ->
// SchoolCapabilityGuard on an attendance-session read). Every operation is
// counted by a recording proxy, so a new per-request read anywhere in the
// chain moves the number. The pin is a measured ceiling, not a target; lower
// it when a duplicate is removed. Duplicates are removed only by request-scoped
// memoisation: nothing here is cached across requests (OWNER-RELEASE-001 item
// 5), which the revocation test below proves.

const TENANT = '10000000-0000-4000-8000-0000000005c1';
const SCHOOL = '20000000-0000-4000-8000-0000000005c1';
const TEACHER = '30000000-0000-4000-8000-0000000005c1';
const GRANT = '40000000-0000-4000-8000-0000000005c1';

/** Measured 2026-11-18 on fix/op-scale after the request-scoped memo. */
export const SCALE_SIGNED_IN_QUERY_CEILING = 15;

interface Rec {
  calls: string[];
  revokeGrant: boolean;
  /** No user_roles row and no profile school: the invited (grant-only) account. */
  grantOnly?: boolean;
}

function counting(rec: Rec): PrismaService {
  const data: Record<string, (args: any) => unknown> = {
    'profiles.findUnique': () => ({
      tenant_id: TENANT,
      organization_id: rec.grantOnly ? null : SCHOOL,
      status: 'active',
      updated_at: new Date('2026-11-01T00:00:00Z'),
      must_change_password: false,
    }),
    'tenants.findUnique': () => ({
      status: 'active',
      is_active: true,
      subscription_status: 'active',
    }),
    'tenants.findFirst': () => ({
      status: 'active',
      is_active: true,
      subscription_status: 'active',
    }),
    'user_roles.findMany': () =>
      rec.grantOnly
        ? []
        : [{ role: 'teacher', tenant_id: TENANT, organization_id: SCHOOL }],
    'organizations.findFirst': () => ({
      id: SCHOOL,
      type: 'school',
      is_active: true,
    }),
    'organizations.findMany': () => [
      { id: SCHOOL, type: 'school', is_active: true, archived_at: null },
    ],
    'tenant_security_settings.findUnique': () => ({ require_mfa: false }),
    'public_users.findFirst': () => ({
      status: 'active',
      deleted_at: null,
      tenant_id: TENANT,
    }),
    'user_sessions.updateMany': () => ({ count: 1 }),
    'access_grants.findMany': (args) =>
      args?.where?.scope_kind === 'SCHOOL' &&
      args?.where?.role !== 'school_administrator'
        ? [
            {
              id: GRANT,
              organization_id: SCHOOL,
              role: 'teacher',
              tenant_id: TENANT,
            },
          ]
        : [],
    'access_grant_revocations.findMany': () =>
      rec.revokeGrant ? [{ grant_id: GRANT }] : [],
  };
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) =>
          jest.fn(async (args: unknown) => {
            const key = `${name}.${method}`;
            rec.calls.push(key);
            const hit = data[key];
            if (hit) return hit(args);
            if (method === 'findMany') return [];
            if (method.endsWith('Many') || method === 'upsert')
              return { count: 0 };
            return null;
          }),
      },
    );
  const root: Record<string, unknown> = {};
  const proxy: unknown = new Proxy(root, {
    get: (_t, prop: string) => {
      if (prop === 'then') return undefined;
      if (
        prop === '$queryRaw' ||
        prop === '$executeRaw' ||
        prop === '$queryRawUnsafe'
      ) {
        return jest.fn(async () => {
          rec.calls.push(prop);
          return prop === '$executeRaw' ? 0 : [];
        });
      }
      if (prop === '$transaction') {
        return jest.fn(async (fn: unknown) =>
          typeof fn === 'function'
            ? (fn as (tx: unknown) => unknown)(proxy)
            : Promise.all(fn as unknown[]),
        );
      }
      return (root[prop] ??= model(prop));
    },
  });
  return proxy as PrismaService;
}

const handler = () => undefined;
Reflect.defineMetadata(
  SCHOOL_CAPABILITY_KEY,
  ['BP-ATTENDANCE-PROJECTION-001'],
  handler,
);
class AttendanceRoute {}

function ctx(req: object): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => AttendanceRoute,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({}) }),
  } as unknown as ExecutionContext;
}

function signedInRequest() {
  return {
    headers: {},
    params: {},
    query: {},
    body: {},
    originalUrl: '/api/attendance/sessions',
    user: {
      sub: TEACHER,
      userId: TEACHER,
      sessionId: 'session-5c1',
      iat: 1_800_000_000,
    } as Record<string, unknown>,
  };
}

/** One signed-in V1 request through the real guard chain. */
async function oneRequest(prisma: PrismaService): Promise<boolean> {
  const reflector = new Reflector();
  const req = signedInRequest();
  await new MustChangePasswordGuard(reflector, prisma).canActivate(ctx(req));
  await new MfaPolicyGuard(reflector, prisma).canActivate(ctx(req));
  const principal = await new SupabaseStrategy(prisma).validate(
    req as never,
    {
      sub: TEACHER,
      role: 'authenticated',
      session_id: 'session-5c1',
      iat: 1_800_000_000,
      exp: 1_900_000_000,
    } as never,
  );
  Object.assign(req.user, principal);
  return new SchoolCapabilityGuard(reflector, prisma).canActivate(ctx(req));
}

describe('SCALE-1 signed-in request query count (INV-SCALE-001)', () => {
  const saved = { ...process.env };
  beforeAll(() => {
    process.env.SUPABASE_URL = 'https://scale.supabase.co';
    process.env.SUPABASE_JWT_SECRET = 'scale-test-secret';
  });
  afterAll(() => {
    process.env = saved;
  });

  it('SCALE-1-count: one representative V1 request issues at most the measured ceiling', async () => {
    const rec: Rec = { calls: [], revokeGrant: false };
    await expect(oneRequest(counting(rec))).resolves.toBe(true);
    // Printed for the measurement record.
    console.log(
      `SCALE-1 queries=${rec.calls.length} ${JSON.stringify(rec.calls)}`,
    );
    expect(rec.calls.length).toBeLessThanOrEqual(SCALE_SIGNED_IN_QUERY_CEILING);
  });

  it('SCALE-1-grant-only: the invited (grant-only) request issues at most the same ceiling', async () => {
    const rec: Rec = { calls: [], revokeGrant: false, grantOnly: true };
    await expect(oneRequest(counting(rec))).resolves.toBe(true);
    console.log(
      `SCALE-1 grant-only queries=${rec.calls.length} ${JSON.stringify(rec.calls)}`,
    );
    expect(rec.calls.length).toBeLessThanOrEqual(SCALE_SIGNED_IN_QUERY_CEILING);
    // The principal's grant rows are read once per request (INV-SCALE-001).
    for (const read of [
      'access_grant_revocations.findMany',
      'organizations.findMany',
    ]) {
      expect(rec.calls.filter((c) => c === read)).toHaveLength(1);
    }
  });

  it('SCALE-1-grant-only-revocation: a revocation landing between requests denies the next grant-only request', async () => {
    const rec: Rec = { calls: [], revokeGrant: false, grantOnly: true };
    const prisma = counting(rec);
    await expect(oneRequest(prisma)).resolves.toBe(true);
    rec.revokeGrant = true;
    await expect(oneRequest(prisma)).rejects.toThrow(
      'The capability for this operation is not granted.',
    );
  });

  it('SCALE-1-no-duplicate-row-read: the same public_users row is read once per request', async () => {
    const rec: Rec = { calls: [], revokeGrant: false };
    await oneRequest(counting(rec));
    expect(
      rec.calls.filter((c) => c === 'public_users.findFirst'),
    ).toHaveLength(1);
    expect(rec.calls.filter((c) => c === 'profiles.findUnique')).toHaveLength(
      1,
    );
  });

  it('SCALE-1-no-cross-request-cache: a revocation landing between requests denies the next one', async () => {
    const rec: Rec = { calls: [], revokeGrant: false };
    const prisma = counting(rec);
    await expect(oneRequest(prisma)).resolves.toBe(true);
    const first = rec.calls.length;
    rec.revokeGrant = true;
    await expect(oneRequest(prisma)).rejects.toThrow();
    // The second request read live state again rather than reusing the first.
    expect(rec.calls.length - first).toBeGreaterThan(0);
  });

  it('SCALE-1-pre-scope-reuse: only a same-subject same-session snapshot replaces the live read', async () => {
    const rec: Rec = { calls: [], revokeGrant: false };
    const prisma = counting(rec);
    const payload = {
      sub: TEACHER,
      session_id: 'session-5c1',
      iat: 1_800_000_000,
    };
    await expect(
      assertBearerSessionLiveBeforeScope(prisma, payload, undefined, {
        subjectId: TEACHER,
        sessionId: 'session-5c1',
        sessionRevoked: true,
      }),
    ).rejects.toThrow('signed out');
    expect(rec.calls).toEqual([]);
    // A snapshot of another session never answers for this one.
    await assertBearerSessionLiveBeforeScope(prisma, payload, undefined, {
      subjectId: TEACHER,
      sessionId: 'other-session',
      sessionRevoked: false,
    });
    expect(rec.calls).toEqual(['user_sessions.findMany']);
  });
});
