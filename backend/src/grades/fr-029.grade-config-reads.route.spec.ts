/**
 * Feature 90 FR-029-AC-002, over HTTP through the real RolesGuard: who the two
 * current-configuration reads admit. The admitting case is a ROLE-LABEL case
 * (a user_roles row); a holder of only stored grants is refused and waits for
 * staff admission. Only the identity step is a stand-in.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  ADMIN,
  STAFF,
  TENANT_A,
  TENANT_B,
  grantStoreFake,
  seedGrant,
  SCHOOL_A,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { liveSnapshotPrisma } from '../common/tenancy/G3.3.row-kit.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { GpaRuleController } from './gpa-rule.controller';
import { GpaRuleService } from './gpa-rule.service';
import { GradingScaleVersionController } from './grading-scale-version.controller';
import { GradingScaleVersionService } from './grading-scale-version.service';

const OUTSIDER = '2b000000-0000-4000-8000-0000000000dd';
const NOBODY = '2b000000-0000-4000-8000-0000000000cc';
const PATHS = ['/grades/scale-versions/current', '/grades/gpa-rules/current'];
const scales = { currentVersion: jest.fn() };
const rules = { getCurrentRule: jest.fn() };
let app: INestApplication;

beforeEach(async () => {
  scales.currentVersion.mockReset().mockResolvedValue({ version_no: 1 });
  rules.getCurrentRule.mockReset().mockResolvedValue({ version_no: 1 });
  const grants = grantStoreFake();
  grants.profiles.rows.push(
    { id: NOBODY, tenant_id: TENANT_A },
    { id: OUTSIDER, tenant_id: TENANT_A },
  );
  seedGrant(grants, {
    principal_id: ADMIN,
    organization_id: SCHOOL_A,
    role: 'school_administrator',
  });
  const prisma = liveSnapshotPrisma(TENANT_A, {
    ...grants,
    user_roles: table(
      [
        { user_id: STAFF, tenant_id: TENANT_A, role: 'admin' },
        { user_id: OUTSIDER, tenant_id: TENANT_B, role: 'admin' },
      ],
      [],
    ),
  });
  const moduleRef = await Test.createTestingModule({
    controllers: [GradingScaleVersionController, GpaRuleController],
    providers: [
      RolesGuard,
      { provide: PrismaService, useValue: prisma },
      { provide: GradingScaleVersionService, useValue: scales },
      { provide: GpaRuleService, useValue: rules },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        req.user = {
          sub: req.headers['x-test-principal'],
          tenant_id: TENANT_A,
        };
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication();
  await app.init();
});
afterEach(() => app.close());

const read = (path: string, principal: string) =>
  request(app.getHttpServer() as never)
    .get(path)
    .set('x-test-principal', principal);

describe.each(PATHS)('FR-029-AC-002 GET %s', (path) => {
  it('admits a school-role holder (role-label case) with the session tenant', async () => {
    await read(path, STAFF).expect(200);
    const [call] = [
      ...scales.currentVersion.mock.calls,
      ...rules.getCurrentRule.mock.calls,
    ];
    expect(call).toEqual([TENANT_A]);
  });

  it.each([
    ['a person with no grant and no role', NOBODY],
    ['a holder of only a stored grant', ADMIN],
    ['a role held in another tenant', OUTSIDER],
  ])('refuses %s', async (_name, principal) => {
    await read(path, principal).expect(403);
    expect(scales.currentVersion).not.toHaveBeenCalled();
    expect(rules.getCurrentRule).not.toHaveBeenCalled();
  });
});
