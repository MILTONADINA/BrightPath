import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { PrismaService } from '../prisma/prisma.service';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { PrincipalSessionRevokeController } from './principal-session-revoke.controller';
import { SecurityWriteService } from './security-write.service';

const revokeAllUserSessions = jest.fn();
jest.mock('../auth/session-tracking.helper', () => ({
  ...jest.requireActual('../auth/session-tracking.helper'),
  revokeAllUserSessions: (...args: unknown[]): unknown =>
    revokeAllUserSessions(...args),
}));

/**
 * AZ-041 / AUTH-056 (second family): POST /security/sessions/:userId/revoke-all
 * (BP-SESSION-REVOKE-001). The REAL controller, SameTenantUserGuard and
 * SecurityWriteService run over a Prisma double (service_role: no RLS).
 * SchoolCapabilityGuard is replaced by a stand-in that publishes only what it
 * publishes in production: the granted-school organizationScope.
 *
 * Secure outcome: a sibling-school person, a tenant-2 person and an unknown id
 * all answer the SAME 404 "User not found" before any effect, so the route is
 * not an oracle for "this id is a person in another school of my tenant".
 */
const TENANT_1 = '10000000-0000-4000-8000-000000000001';
const TENANT_2 = '20000000-0000-4000-8000-000000000002';
const SCHOOL_A = 'a0000000-0000-4000-8000-00000000000a';
const SCHOOL_B = 'b0000000-0000-4000-8000-00000000000b';
const SCHOOL_X = 'c0000000-0000-4000-8000-00000000000c';
const ADMIN_A = 'aaaa0000-0000-4000-8000-000000000001';
const USER_A = 'bbbb0000-0000-4000-8000-00000000000a';
const USER_B = 'bbbb0000-0000-4000-8000-00000000000b';
const USER_T2 = 'bbbb0000-0000-4000-8000-0000000000c2';
const UNKNOWN = 'bbbb0000-0000-4000-8000-0000000000ff';

const PROFILES = [
  { id: ADMIN_A, tenant_id: TENANT_1, organization_id: SCHOOL_A },
  { id: USER_A, tenant_id: TENANT_1, organization_id: SCHOOL_A },
  { id: USER_B, tenant_id: TENANT_1, organization_id: SCHOOL_B },
  { id: USER_T2, tenant_id: TENANT_2, organization_id: SCHOOL_X },
];
type Where = Record<string, unknown>;
const matches = (row: Record<string, unknown>, where: Where) =>
  Object.entries(where).every(([key, value]) => row[key] === value);

const prisma = {
  profiles: {
    findUnique: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(PROFILES.find((row) => matches(row, where)) ?? null),
    ),
    findFirst: jest.fn(({ where }: { where: Where }) =>
      Promise.resolve(PROFILES.find((row) => matches(row, where)) ?? null),
    ),
  },
};

describe('AZ-041 / AUTH-056 principal revoke-all is school-scoped with no existence oracle', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [PrincipalSessionRevokeController],
      providers: [
        SameTenantUserGuard,
        { provide: PrismaService, useValue: prisma },
        {
          provide: SecurityWriteService,
          useFactory: () => new SecurityWriteService(prisma),
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: ADMIN_A,
            tenant_id: TENANT_1,
          };
          return true;
        },
      })
      .overrideGuard(SchoolCapabilityGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().organizationScope = {
            tenantWide: false,
            organizationIds: [SCHOOL_A],
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() =>
    revokeAllUserSessions.mockReset().mockResolvedValue({ count: 2 }),
  );

  const revokeAll = (target: string) =>
    request(app.getHttpServer()).post(
      `/api/v1/security/sessions/${target}/revoke-all`,
    );

  it('AZ-041: the route runs SameTenantUserGuard after the capability guard', () => {
    const guards: unknown[] =
      Reflect.getMetadata('__guards__', PrincipalSessionRevokeController) ?? [];
    expect(guards).toEqual([
      SupabaseGuard,
      SchoolCapabilityGuard,
      SameTenantUserGuard,
    ]);
  });

  it('AZ-041: an in-scope school-A administrator revokes a school-A person', async () => {
    await revokeAll(USER_A).expect(200);
    expect(revokeAllUserSessions).toHaveBeenCalledWith(
      expect.anything(),
      USER_A,
      { tenantId: TENANT_1, custodyActor: 'TENANT_ADMINISTRATOR' },
    );
  });

  it('AZ-041: school-B, tenant-2 and unknown targets answer one identical 404 "User not found"', async () => {
    const sibling = await revokeAll(USER_B);
    const foreign = await revokeAll(USER_T2);
    const unknown = await revokeAll(UNKNOWN);
    for (const res of [sibling, foreign, unknown]) {
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('User not found');
    }
    expect(revokeAllUserSessions).not.toHaveBeenCalled();
  });
});
