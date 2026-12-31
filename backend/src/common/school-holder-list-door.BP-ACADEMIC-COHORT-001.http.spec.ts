/**
 * The one-class read through its real controller, service and
 * RolesGuard. Only the session guard is replaced. The people hold a stored
 * grant and no user_roles row.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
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
import { ClassesController } from '../classes/classes.controller';
import { ClassesService } from '../classes/classes.service';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  HELD_CLASS_SELECT,
} from './school-holder-list-door';

const CLASS_ID = '11111111-1111-4111-8111-111111111111';
const ROUTES = [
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
    classRow: jest.fn().mockResolvedValue({ id: CLASS_ID }),
  };
  const known: Record<string, unknown> = {
    classes: { findFirst: reads.classRow },
  };
  const db = new Proxy(world.db, {
    get: (target, key) => known[key as string] ?? target[key],
  });
  const module = await Test.createTestingModule({
    controllers: [
      ClassesController,
    ],
    providers: [
      { provide: PrismaService, useValue: db },
      RolesGuard,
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

describe('BP-ACADEMIC-COHORT-001 school-holder read of one class', () => {
  it('admits a grant-only holder, inside the granted school and named columns only', async () => {
    const { app, reads } = await boot({});
    for (const route of ROUTES)
      await request(app.getHttpServer()).get(route).expect(200);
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
    expect(reads.classRow).not.toHaveBeenCalled();
    await app.close();
  });
});
