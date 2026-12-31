/**
 * P1-3: the class form's two reads through the real route and role guard. A
 * stored BP-ACADEMIC-COHORT-001 school grant opens them for its own school
 * with no role label; without it they are refused.
 */
import request from 'supertest';
import {
  grantWorld,
  moduleOver,
  OTHER_TENANT,
  PAST,
  SCHOOL,
  type GrantWorld,
  type Row,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { ClassFormChoicesController } from './class-form-choices.controller';
import { ClassesService } from './classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { classesListWhere } from './classes-list-scope.helper';

const classes = {
  findAll: jest.fn().mockResolvedValue({ data: [], meta: {} }),
  findAllGradeLevels: jest.fn().mockResolvedValue([]),
};

class RouteModule {}
const route = {
  module: RouteModule,
  controllers: [ClassFormChoicesController],
  providers: [
    { provide: PrismaService, useValue: {} },
    { provide: ClassesService, useValue: classes },
  ],
};

async function get(path: string, seed: (world: GrantWorld) => unknown) {
  const world = grantWorld();
  world.rows('access_grants').length = 0;
  seed(world);
  const app = await moduleOver(world, [route]);
  try {
    return await request(app.getHttpServer()).get(path);
  } finally {
    await app.close();
  }
}

const COHORT = 'BP-ACADEMIC-COHORT-001';
const holder =
  (overrides: Row = {}) =>
  (world: GrantWorld) =>
    world.grant({
      role: 'school_administrator',
      operations: [COHORT],
      ...overrides,
    });

describe.each([
  [
    '/classes/form/classes',
    () => classes.findAll.mock.calls[0][1].grantedSchools,
  ],
  [
    '/classes/form/grade-levels',
    () => classes.findAllGradeLevels.mock.calls[0][1],
  ],
])('GET %s for the class form', (path, grantedSchools) => {
  beforeEach(() => jest.clearAllMocks());

  it('admits the stored grant, for its own school only', async () => {
    expect((await get(path, holder())).status).toBe(200);
    expect(grantedSchools()).toEqual([SCHOOL]);
  });

  it.each([
    ['no grant', () => undefined],
    ['a grant of a role without it', holder({ role: 'finance_preparer' })],
    ['a grant of another tenant', holder({ tenant_id: OTHER_TENANT })],
    ['an ended grant', holder({ effective_to: PAST })],
    ['a revoked grant', (world: GrantWorld) => world.revoke(holder()(world))],
  ])('refuses %s', async (_name, seed) => {
    expect((await get(path, seed)).status).toBe(403);
    expect(classes.findAll).not.toHaveBeenCalled();
    expect(classes.findAllGradeLevels).not.toHaveBeenCalled();
  });
});

describe('the services inside the granted schools', () => {
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    grade_levels: { findMany: jest.fn().mockResolvedValue([]) },
  };

  it('lists classes of the granted school only, asking no role row', async () => {
    const where = await classesListWhere(prisma as never, 'u1', [SCHOOL]);
    expect(where).toEqual({
      tenant_id: 't1',
      is_active: true,
      organization_id: { in: [SCHOOL] },
    });
  });

  it('lists grade levels of the granted school and the tenant-wide ones', async () => {
    const service = new ClassesGradeLevelsService(prisma as never);
    await service.findAllGradeLevels('u1', [SCHOOL]);
    expect(prisma.grade_levels.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
      AND: [
        {
          OR: [
            { organization_id: { in: [SCHOOL] } },
            { organization_id: null },
          ],
        },
      ],
    });
  });
});
