import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import { RolesGuard } from '../auth/roles.guard';
import type { PrismaService } from '../prisma/prisma.service';
import {
  compiledRoutesOf,
  loadAppModule,
  routeContext,
} from '../common/testing/app-module-routes.spec-helper';
import { UniversityResearchMineService } from './university-research-mine.service';
import {
  THESIS_READ_CAPABILITY,
  UniversityThesisListController,
} from './university-thesis-list.controller';
import { UniversityThesisPageService } from './university-thesis-page.service';

const context = (tenantWide: boolean) =>
  ({
    tenantId: TENANT,
    userId: PERSON,
    roleRows: [],
    organizationScope: {
      tenantWide,
      organizationIds: tenantWide ? [] : [SCHOOL],
    },
  }) as never;
process.env.ENCRYPTION_KEY = 'ab'.repeat(32);
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe('FR-025 thesis list for a granted deputy vice-chancellor', () => {
  const row = (n: number) => ({
    project_id: uuid(n),
    title: `T${n}`,
    first_name: 'A',
    last_name: 'B',
    submitted_at: new Date('2026-01-02T10:00:00Z'),
    policy_zone: null,
    tenant_zone: 'UTC',
    has_result: false,
    has_examiner: false,
  });

  it('FR-025-AC-THESIS-GRANT pages by cursor inside the granted schools', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([row(1), row(2)]);
    const service = new UniversityThesisPageService({ $queryRaw } as never);
    const first = await service.list(context(false), { limit: 1 });
    expect(first.items.map((item) => item.id)).toEqual([uuid(1)]);
    expect(first.next_cursor).not.toBeNull();
    const sql = $queryRaw.mock.calls[0][0] as {
      sql: string;
      values: unknown[];
    };
    expect(sql.sql).toContain('pg.organization_id = ANY');
    expect(sql.values).toContain(TENANT);
    await service.list(context(false), {
      limit: 1,
      cursor: first.next_cursor!,
    });
    const next = $queryRaw.mock.calls[1][0] as { values: unknown[] };
    expect(next.values).toContain(uuid(1));
    await expect(
      service.list(context(true), { cursor: first.next_cursor! }),
    ).rejects.toMatchObject({ response: expect.anything() });
  });

  it('FR-025-AC-THESIS-GRANT no role label admits; only the stored grant does', async () => {
    const world = grantWorld();
    world.db.$queryRaw = () =>
      Promise.resolve([
        {
          factor_id: 'f',
          elevated_at: new Date(),
          principal_epoch: 0,
          has_verified_factor: true,
        },
      ]);
    const route = compiledRoutesOf(loadAppModule()).find(
      (r) => r.binding === 'GET /api/v1/university/dvc/thesis',
    )!;
    expect(route.controller).toBe(UniversityThesisListController);
    const attempt = () =>
      new RolesGuard(
        new Reflector(),
        world.db as unknown as PrismaService,
      ).canActivate(
        routeContext(route, {
          method: 'GET',
          user: { sub: PERSON, tenant_id: TENANT, sessionId: 's' },
          headers: {},
          params: {},
          query: {},
          body: {},
        }),
      );
    await expect(attempt()).rejects.toThrow(ForbiddenException);
    world.named(THESIS_READ_CAPABILITY, { tenant_id: TENANT });
    await expect(attempt()).resolves.toBe(true);
  });
});

describe('FR-011 own research projects', () => {
  it('FR-011-AC-OWN-PROJECTS reads only the signed-in student projects', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([{ id: uuid(1), title: 'T', status: 'proposal' }]);
    const findFirst = jest.fn().mockResolvedValue({ id: 'student-1' });
    const service = new UniversityResearchMineService({
      students: { findFirst },
      research_projects: { findMany },
    } as never);
    const page = await service.list(context(false), {});
    expect(page.next_cursor).toBeNull();
    expect(findFirst.mock.calls[0][0]).toMatchObject({
      where: { profile_id: PERSON, tenant_id: TENANT, deleted_at: null },
    });
    expect(findMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: TENANT,
        student_program_enrollments: { student_id: 'student-1' },
      },
    });
    findFirst.mockResolvedValue(null);
    await expect(service.list(context(false), {})).resolves.toMatchObject({
      items: [],
    });
    expect(findMany).toHaveBeenCalledTimes(1);
  });
});
