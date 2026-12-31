/**
 * The grade-level and class reads through their real controllers, services and
 * RolesGuard. Only the session guard is replaced. The people hold a stored
 * grant and no user_roles row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AcademicGradeLevelsController } from '../academic-grade-levels.controller';
import { GradeLevelsService } from '../academic/grade-levels.service';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ClassesGradeLevelsController } from '../classes/classes-grade-levels.controller';
import { ClassesController } from '../classes/classes.controller';
import { ClassesService } from '../classes/classes.service';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  HELD_CLASS_SELECT,
  HELD_GRADE_LEVEL_SELECT,
} from './school-holder-list-door';

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const ROUTES = [
  '/academic/grade-levels',
  '/classes/grade-levels',
  `/classes/${CLASS_ID}`,
];

async function boot(options: { grantTenant?: string; grant?: boolean }) {
  const world = grantWorld();
  if (options.grant !== false)
    world.grant({
      tenant_id: options.grantTenant ?? TENANT,
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
    });
  const reads = {
    gradeLevels: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    classRow: jest.fn().mockResolvedValue({ id: CLASS_ID }),
  };
  const known: Record<string, unknown> = {
    grade_levels: { findMany: reads.gradeLevels, count: reads.count },
    classes: { findFirst: reads.classRow },
  };
  const db = new Proxy(world.db, {
    get: (target, key) => known[key as string] ?? target[key],
  });
  const module = await Test.createTestingModule({
    controllers: [
      AcademicGradeLevelsController,
      ClassesGradeLevelsController,
      ClassesController,
    ],
    providers: [
      { provide: PrismaService, useValue: db },
      RolesGuard,
      GradeLevelsService,
      ClassesService,
      ClassesGradeLevelsService,
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user?: object;
        }>();
        req.user = {
          sub: PERSON,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...(req.headers['x-impersonated']
            ? { actorSub: 'support-1', impersonationSessionId: 'imp-1' }
            : {}),
        };
        return true;
      },
    })
    .compile();
  const app: INestApplication = module.createNestApplication();
  await app.init();
  return { app, reads };
}

describe('BP-ACADEMIC-COHORT-001 school-holder reads of grade levels and classes', () => {
  it('admits a grant-only holder, inside the granted school and named columns only', async () => {
    const { app, reads } = await boot({});
    for (const route of ROUTES)
      await request(app.getHttpServer()).get(route).expect(200);
    for (const [call] of reads.gradeLevels.mock.calls) {
      expect(call.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
      });
      expect(call.select).toEqual(HELD_GRADE_LEVEL_SELECT);
    }
    expect(reads.gradeLevels).toHaveBeenCalledTimes(2);
    expect(reads.classRow).toHaveBeenCalledWith({
      where: {
        id: CLASS_ID,
        tenant_id: TENANT,
        organization_id: { in: [SCHOOL] },
      },
      select: HELD_CLASS_SELECT,
    });
    await app.close();
  });

  it.each([
    ['no grant', { grant: false }, {}, 403],
    ['a grant in another tenant', { grantTenant: OTHER_TENANT }, {}, 403],
    ['a support session', {}, { 'x-impersonated': '1' }, 403],
    ['a sibling school', {}, { 'x-school-id': SIBLING }, 404],
  ])('refuses %s', async (_label, options, headers, status) => {
    const { app, reads } = await boot(options);
    for (const route of ROUTES)
      await request(app.getHttpServer())
        .get(route)
        .set(headers as Record<string, string>)
        .expect(status);
    expect(reads.gradeLevels).not.toHaveBeenCalled();
    expect(reads.classRow).not.toHaveBeenCalled();
    await app.close();
  });
});
