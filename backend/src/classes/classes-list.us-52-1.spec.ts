import { ClassesService } from './classes.service';
import type { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { matches, type Row } from '../common/testing/in-memory-where';

/**
 * US-52.1 / FR-001 / FR-002: GET /classes runs through ClassesService.findAll.
 * Its rows and cohort count come from one snapshot under the caller's school
 * scope, and meta labels page_count separately from cohort_total.
 */
const TENANT = 'tenant-a';
const AS_OF = '2026-11-10T07:00:00.000Z';

const classes: Row[] = [
  {
    id: 'c1',
    tenant_id: TENANT,
    organization_id: 'school-1',
    is_active: true,
    class_sections: [],
  },
  {
    id: 'c2',
    tenant_id: TENANT,
    organization_id: 'school-1',
    is_active: true,
    class_sections: [],
  },
  {
    id: 'c3',
    tenant_id: TENANT,
    organization_id: 'school-2',
    is_active: true,
    class_sections: [],
  },
];

function buildService() {
  const tx: any = {
    $queryRaw: jest.fn(async () => [{ now: new Date(AS_OF) }]),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        where.user_id === 'school-1-admin'
          ? [{ role: 'admin', organization_id: 'school-1' }]
          : [],
      ),
    },
    classes: {
      findMany: jest.fn(async ({ where, skip = 0, take }: any) =>
        classes
          .filter((row) => matches(row, where))
          .slice(skip, take === undefined ? undefined : skip + take),
      ),
      count: jest.fn(
        async ({ where }: { where: Row }) =>
          classes.filter((row) => matches(row, where)).length,
      ),
    },
  };
  tx.$transaction = jest.fn(async (fn: (client: unknown) => Promise<unknown>) =>
    fn(tx),
  );
  return {
    prisma: tx,
    service: new ClassesService(tx as never, {} as ClassesGradeLevelsService),
  };
}

describe('US-52.1 FR-001 FR-002 GET /classes totals', () => {
  beforeEach(() => jest.clearAllMocks());

  it('US-52.1 FR-001 rows and the count share one scope predicate and snapshot', async () => {
    const { prisma, service } = buildService();

    await service.findAll('school-1-admin', { page: 1, limit: 1 });

    const rowsWhere = prisma.classes.findMany.mock.calls[0][0].where;
    expect(prisma.classes.count.mock.calls[0][0].where).toEqual(rowsWhere);
    expect(JSON.stringify(rowsWhere)).toContain('school-1');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('US-52.1 FR-002 page_count is this page and cohort_total is the scoped count', async () => {
    const { service } = buildService();

    const result = await service.findAll('school-1-admin', {
      page: 1,
      limit: 1,
    });

    expect(result.data.map((row: Row) => row.id)).toEqual(['c1']);
    expect(result.meta).toMatchObject({
      total: 2,
      cohort_total: 2,
      page_count: 1,
      page: 1,
      limit: 1,
      hasMore: true,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
    });
    expect(result.meta).toHaveProperty(
      'scope_digest',
      expect.stringMatching(/^[a-f0-9]{64}$/),
    );
  });
});
