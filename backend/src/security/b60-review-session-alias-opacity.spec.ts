import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma, matches, Row } from '../common/testing/in-memory-where';
import { SecurityWriteController } from './security-write.controller';
import { SecurityWriteService } from './security-write.service';
import { SecurityService } from './security.service';

// INV-VERIFY-013 / INV-TENANCY-041: the revoke-all fix added a target
// guard to PrincipalSessionRevokeController, not these administrative aliases.
// Real HTTP controller + service; only authentication/role-scope publication
// and persistence are synthetic. No session provider or database is contacted.
const TENANT = '10000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '20000000-0000-4000-8000-000000000002';
const SCHOOL_A = 'a0000000-0000-4000-8000-000000000001';
const SCHOOL_B = 'b0000000-0000-4000-8000-000000000002';
const CALLER = 'c0000000-0000-4000-8000-000000000001';
const LOCAL = 'd0000000-0000-4000-8000-000000000001';
const SIBLING = 'd0000000-0000-4000-8000-000000000002';
const FOREIGN = 'd0000000-0000-4000-8000-000000000003';
const MISSING = 'd0000000-0000-4000-8000-000000000004';
const SESSION = 'e0000000-0000-4000-8000-000000000001';
const profiles = [
  { id: CALLER, tenant_id: TENANT, organization_id: SCHOOL_A },
  { id: LOCAL, tenant_id: TENANT, organization_id: SCHOOL_A },
  { id: SIBLING, tenant_id: TENANT, organization_id: SCHOOL_B },
  { id: FOREIGN, tenant_id: OTHER_TENANT, organization_id: SCHOOL_B },
];
const findProfile = ({ where }: { where: Row }) =>
  Promise.resolve(profiles.find((row) => matches(row, where)) ?? null);
const db = {
  profiles: {
    findUnique: jest.fn(findProfile),
    findFirst: jest.fn(findProfile),
  },
  login_attempts: { deleteMany: jest.fn(async () => ({ count: 1 })) },
  user_sessions: { updateMany: jest.fn() },
  $transaction: jest.fn(),
};

const routes = [
  ['delete', 'post'],
  ['sign-out-all', 'post'],
  ['clear-login-attempts', 'delete'],
] as const;

function refusal(res: { status: number; body: Record<string, unknown> }) {
  return { status: res.status, message: res.body.message };
}

describe('B60-R1 session aliases preserve administrative target opacity', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [SecurityWriteController],
      providers: [
        { provide: PrismaService, useValue: db },
        {
          provide: SecurityWriteService,
          useValue: new SecurityWriteService(asPrisma(db)),
        },
        { provide: SecurityService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().user = {
            sub: CALLER,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest().organizationScope = {
            tenantWide: false,
            organizationIds: [SCHOOL_A],
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => app.close());
  beforeEach(() => jest.clearAllMocks());

  const call = (
    route: readonly [string, 'post' | 'delete'],
    target: string,
  ) => {
    const [action, method] = route;
    const path =
      action === 'clear-login-attempts'
        ? `/api/v1/security/login-attempts/${target}`
        : `/api/v1/security/sessions/${target}/${action}`;
    return request(app.getHttpServer())
      [method](path)
      .send({
        sessionIds: [SESSION],
      });
  };

  it.each(routes)(
    'B60-R1: %s must hide a sibling-school person exactly like an unknown person',
    async (action, method) => {
      const route = [action, method] as const;
      const sibling = await call(route, SIBLING);
      const missing = await call(route, MISSING);
      const foreign = await call(route, FOREIGN);
      expect(refusal(sibling)).toEqual(refusal(missing));
      expect(refusal(sibling)).toEqual(refusal(foreign));
      expect(sibling.status).toBe(404);
      expect(sibling.body.message).toBe('User not found');
      expect(db.profiles.findUnique).not.toHaveBeenCalled();
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(db.user_sessions.updateMany).not.toHaveBeenCalled();
      expect(db.login_attempts.deleteMany).not.toHaveBeenCalled();
    },
  );

  it.each(routes)(
    'B60-R1 control: %s hides a foreign-tenant person exactly like an unknown person',
    async (action, method) => {
      const route = [action, method] as const;
      const foreign = await call(route, FOREIGN);
      const missing = await call(route, MISSING);
      expect(refusal(foreign)).toEqual(refusal(missing));
      expect(foreign.status).toBe(404);
      expect(db.$transaction).not.toHaveBeenCalled();
      expect(db.user_sessions.updateMany).not.toHaveBeenCalled();
      expect(db.login_attempts.deleteMany).not.toHaveBeenCalled();
    },
  );

  it('B60-R1 control: an in-school admin can clear in-school login attempts', async () => {
    const res = await call(routes[2], LOCAL);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ count: 1 });
    expect(db.login_attempts.deleteMany).toHaveBeenCalledWith({
      where: { user_id: LOCAL, tenant_id: TENANT },
    });
  });
});
