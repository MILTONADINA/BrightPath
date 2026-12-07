import {
  ExecutionContext,
  ForbiddenException,
  INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { SecurityController } from './security.controller';
import { SecurityService } from './security.service';
import { SecuritySessionsService } from './security-sessions.service';
import { SecuritySettingsService } from './security-settings.service';

/**
 * AZ-041 / AUTH-056 attack tests: administrator session listing and
 * "terminate others" on GET /security/sessions/:userId and
 * POST /security/sessions/:userId/terminate-others, plus the self-service
 * DELETE /security/sessions/:sessionId.
 *
 * The REAL SameTenantUserGuard and SecurityController run over a Prisma
 * double (service_role semantics: no RLS, so the guard's predicates are the
 * only isolation). SupabaseGuard is replaced by a synthetic principal table;
 * RolesGuard is replaced by a stand-in that reproduces only the two outputs
 * this route family consumes (route-role admission and the per-row school
 * scope), so the guard under test sees exactly what production publishes.
 */
const TENANT_1 = '10000000-0000-4000-8000-000000000001';
const TENANT_2 = '20000000-0000-4000-8000-000000000002';
const SCHOOL_A = 'a0000000-0000-4000-8000-00000000000a';
const SCHOOL_B = 'b0000000-0000-4000-8000-00000000000b';
const SCHOOL_X = 'c0000000-0000-4000-8000-00000000000c';

const ADMIN_A = 'aaaa0000-0000-4000-8000-000000000001';
const TEACHER_A = 'aaaa0000-0000-4000-8000-000000000002';
const OWNER_T1 = 'aaaa0000-0000-4000-8000-000000000003';
const USER_A = 'bbbb0000-0000-4000-8000-00000000000a';
const USER_B = 'bbbb0000-0000-4000-8000-00000000000b';
const USER_T2 = 'bbbb0000-0000-4000-8000-0000000000c2';
const MULTI_HOME_B = 'bbbb0000-0000-4000-8000-0000000000ab';
const UNKNOWN = 'bbbb0000-0000-4000-8000-0000000000ff';
const FOREIGN_SESSION = 'dddd0000-0000-4000-8000-0000000000b1';
const OWN_SESSION = 'dddd0000-0000-4000-8000-0000000000a1';

type Scope = { tenantWide: boolean; organizationIds: string[] };
type Principal = { sub: string; tenant_id: string; role: string; scope: Scope };

const PRINCIPALS: Record<string, Principal> = {
  [ADMIN_A]: {
    sub: ADMIN_A,
    tenant_id: TENANT_1,
    role: 'admin',
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  },
  [TEACHER_A]: {
    sub: TEACHER_A,
    tenant_id: TENANT_1,
    role: 'teacher',
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  },
  [OWNER_T1]: {
    sub: OWNER_T1,
    tenant_id: TENANT_1,
    role: 'owner',
    scope: { tenantWide: true, organizationIds: [] },
  },
};

/** profiles: one home school per person (the target predicate the guard reads). */
const PROFILES = [
  { id: USER_A, tenant_id: TENANT_1, organization_id: SCHOOL_A },
  { id: USER_B, tenant_id: TENANT_1, organization_id: SCHOOL_B },
  { id: USER_T2, tenant_id: TENANT_2, organization_id: SCHOOL_X },
  // Holds a school-A role row too, but the home school is B.
  { id: MULTI_HOME_B, tenant_id: TENANT_1, organization_id: SCHOOL_B },
];

const SESSIONS = [
  {
    id: FOREIGN_SESSION,
    user_id: USER_B,
    tenant_id: TENANT_1,
    session_token: 'tok-b',
  },
  {
    id: OWN_SESSION,
    user_id: ADMIN_A,
    tenant_id: TENANT_1,
    session_token: 'tok-admin',
  },
];

type Where = Record<string, unknown>;
const matches = (row: Record<string, unknown>, where: Where) =>
  Object.entries(where).every(([key, value]) => row[key] === value);

const prisma = {
  profiles: {
    findFirst: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(PROFILES.find((row) => matches(row, where)) ?? null),
    ),
  },
  user_sessions: {
    findFirst: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(SESSIONS.find((row) => matches(row, where)) ?? null),
    ),
    updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
  },
  $transaction: jest.fn(),
};

const security = {
  executeFetchUserSessions: jest.fn(() =>
    Promise.resolve({ data: [], next_cursor: null }),
  ),
  executeTerminateAllOtherSessionsForTenant: jest.fn(() =>
    Promise.resolve({ count: 0 }),
  ),
  executeTerminateSession: jest.fn(),
};

describe('AZ-041 / AUTH-056 administrator session routes are school-scoped', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const sessionsService = new SecuritySessionsService(prisma);
    security.executeTerminateSession.mockImplementation(
      (sessionId: string, userId: string) =>
        sessionsService.executeTerminateSession(sessionId, userId),
    );
    const module = await Test.createTestingModule({
      controllers: [SecurityController],
      providers: [
        SameTenantUserGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: SecurityService, useValue: security },
        { provide: SecuritySettingsService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          const principal = PRINCIPALS[String(req.headers['x-principal'])];
          if (!principal) return false;
          req.user = { sub: principal.sub, tenant_id: principal.tenant_id };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const reflector = new Reflector();
          const targets = [context.getHandler(), context.getClass()];
          if (reflector.getAllAndOverride<boolean>(SKIP_ROLES_KEY, targets))
            return true;
          const required =
            reflector.getAllAndOverride<string[]>(ROLES_KEY, targets) ?? [];
          const req = context.switchToHttp().getRequest();
          const principal = PRINCIPALS[req.user.sub];
          if (!required.includes(principal.role))
            throw new ForbiddenException('Insufficient permissions');
          req.organizationScope = principal.scope;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());

  const list = (caller: string, target: string) =>
    request(app.getHttpServer())
      .get(`/api/v1/security/sessions/${target}`)
      .set('x-principal', caller);
  const terminateOthers = (caller: string, target: string) =>
    request(app.getHttpServer())
      .post(`/api/v1/security/sessions/${target}/terminate-others`)
      .set('x-principal', caller)
      .send({ currentSessionId: OWN_SESSION });

  it('AZ-041: the admin route family keeps SameTenantUserGuard and the admin-only role set', () => {
    const guards: unknown[] =
      Reflect.getMetadata('__guards__', SecurityController) ?? [];
    expect(guards).toEqual([SupabaseGuard, RolesGuard, SameTenantUserGuard]);
    for (const handler of [
      SecurityController.prototype.getUserSessions,
      SecurityController.prototype.terminateOthers,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
        'admin',
        'principal',
        'owner',
      ]);
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBeUndefined();
    }
  });

  it('AZ-041: an in-scope school-A admin lists and ends a school-A user’s sessions', async () => {
    await list(ADMIN_A, USER_A).expect(200);
    expect(security.executeFetchUserSessions).toHaveBeenCalledWith(
      USER_A,
      TENANT_1,
      expect.anything(),
    );
    await terminateOthers(ADMIN_A, USER_A).expect(201);
    expect(
      security.executeTerminateAllOtherSessionsForTenant,
    ).toHaveBeenCalledWith(USER_A, OWN_SESSION, TENANT_1);
  });

  it('AZ-041: a school-A admin gets 404 "User not found" for a school-B user (list and terminate)', async () => {
    const listed = await list(ADMIN_A, USER_B).expect(404);
    expect(listed.body.message).toBe('User not found');
    const ended = await terminateOthers(ADMIN_A, USER_B).expect(404);
    expect(ended.body.message).toBe('User not found');
    expect(security.executeFetchUserSessions).not.toHaveBeenCalled();
    expect(
      security.executeTerminateAllOtherSessionsForTenant,
    ).not.toHaveBeenCalled();
  });

  it('AZ-041: a tenant-2 user answers the same 404 as an unknown id (no existence leak)', async () => {
    const foreign = await list(ADMIN_A, USER_T2).expect(404);
    const unknown = await list(ADMIN_A, UNKNOWN).expect(404);
    const sibling = await list(ADMIN_A, USER_B).expect(404);
    expect(foreign.body.message).toBe('User not found');
    expect(unknown.body.message).toBe(foreign.body.message);
    expect(sibling.body.message).toBe(foreign.body.message);
    await terminateOthers(OWNER_T1, USER_T2).expect(404);
    expect(security.executeFetchUserSessions).not.toHaveBeenCalled();
    expect(
      security.executeTerminateAllOtherSessionsForTenant,
    ).not.toHaveBeenCalled();
  });

  it('AZ-041: a multi-school target whose home school is outside the admin scope is refused, not judged by the admin’s school', async () => {
    await list(ADMIN_A, MULTI_HOME_B).expect(404);
    await terminateOthers(ADMIN_A, MULTI_HOME_B).expect(404);
    expect(security.executeFetchUserSessions).not.toHaveBeenCalled();
    expect(
      security.executeTerminateAllOtherSessionsForTenant,
    ).not.toHaveBeenCalled();
  });

  it('AZ-041: a tenant-wide owner may act on any school in the own tenant only', async () => {
    await list(OWNER_T1, USER_B).expect(200);
    await list(OWNER_T1, USER_T2).expect(404);
    expect(security.executeFetchUserSessions.mock.calls).toEqual([
      [USER_B, TENANT_1, {}],
    ]);
  });

  it('AUTH-056: a teacher is refused with 403 before any target lookup', async () => {
    await list(TEACHER_A, USER_A).expect(403);
    await terminateOthers(TEACHER_A, USER_A).expect(403);
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    expect(security.executeFetchUserSessions).not.toHaveBeenCalled();
  });

  it('AUTH-056: DELETE of another user’s session id answers 404 and ends nothing', async () => {
    const res = await request(app.getHttpServer())
      .delete(`/api/v1/security/sessions/${FOREIGN_SESSION}`)
      .set('x-principal', ADMIN_A)
      .expect(404);
    expect(res.body.message).toBe(
      'Session not found or does not belong to user',
    );
    expect(prisma.user_sessions.findFirst).toHaveBeenCalledWith({
      where: { id: FOREIGN_SESSION, user_id: ADMIN_A },
    });
    expect(prisma.user_sessions.updateMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
