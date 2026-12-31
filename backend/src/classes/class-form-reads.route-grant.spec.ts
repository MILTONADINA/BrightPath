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
import { ClassFormClassesService } from './class-form-classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { classesListWhere } from './classes-list-scope.helper';

const classes = {
  findAllGradeLevels: jest.fn().mockResolvedValue([]),
};
const formClasses = {
  findPage: jest.fn().mockResolvedValue({ data: [] }),
};

class RouteModule {}
const route = {
  module: RouteModule,
  controllers: [ClassFormChoicesController],
  providers: [
    { provide: PrismaService, useValue: {} },
    { provide: ClassesService, useValue: classes },
    { provide: ClassFormClassesService, useValue: formClasses },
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
  ['/classes/form/classes', () => formClasses.findPage.mock.calls[0][2]],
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
    expect(formClasses.findPage).not.toHaveBeenCalled();
    expect(classes.findAllGradeLevels).not.toHaveBeenCalled();
  });
});

describe('the services inside the granted schools', () => {
  const root = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'class-form-spec-root-0123456789abcdef';
  });
  afterAll(() => {
    if (root === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = root;
  });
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

  it('pages classes by id behind a cursor bound to the caller and schools', async () => {
    const rows = [{ id: 'a', class_sections: [] }, { id: 'b' }];
    const findMany = jest.fn().mockResolvedValue(rows);
    const service = new ClassFormClassesService({
      ...prisma,
      classes: { findMany },
    } as never);
    const first = await service.findPage('u1', 't1', [SCHOOL], 1);
    expect(first.data.map((row) => row.id)).toEqual(['a']);
    expect(first.meta.hasMore).toBe(true);
    await service.findPage('u1', 't1', [SCHOOL], 1, first.meta.nextCursor!);
    expect(findMany.mock.calls[1][0].where.id).toEqual({ gt: 'a' });
    expect(findMany.mock.calls[1][0].skip).toBeUndefined();
    await expect(
      service.findPage('u2', 't1', [SCHOOL], 1, first.meta.nextCursor!),
    ).rejects.toThrow();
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
