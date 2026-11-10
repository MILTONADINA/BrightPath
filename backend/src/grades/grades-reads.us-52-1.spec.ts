import { GradesReadsService } from './grades-reads.service';

/**
 * US-52.1 / FR-001 / FR-002: the gradebook list counts only rows inside its
 * scope (the same `where` drives the page and the cohort count, read in one
 * snapshot), and its meta labels the page as page_count and the cohort as
 * cohort_total with as_of and scope_digest.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const AS_OF = '2026-11-10T12:00:00.000Z';

describe('US-52.1 FR-002 grades list totals', () => {
  const prisma = {
    grades: { findMany: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([{ now: new Date(AS_OF) }]);
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
  });

  it('US-52.1 FR-001 applies the tenant predicate to the rows and the count alike', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([]);
    prisma.grades.count.mockResolvedValueOnce(0);

    await new GradesReadsService(prisma as never).findAll(TENANT, {});

    const rowsWhere = prisma.grades.findMany.mock.calls[0][0].where;
    expect(prisma.grades.count.mock.calls[0][0].where).toEqual(rowsWhere);
    expect(rowsWhere).toMatchObject({ tenant_id: TENANT, deleted_at: null });
  });

  it('US-52.1 FR-002 labels the page rows as page_count and the count as cohort_total with as_of and scope', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      { id: 'g-1' },
      { id: 'g-2' },
    ]);
    prisma.grades.count.mockResolvedValueOnce(5);

    const result = await new GradesReadsService(prisma as never).findAll(
      TENANT,
      { page: 1, limit: 2 },
    );

    expect(result.data).toHaveLength(2);
    expect(result.meta).toMatchObject({
      total: 5,
      cohort_total: 5,
      page_count: 2,
      page: 1,
      limit: 2,
      hasMore: true,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
    });
    expect(result.meta.scope_digest).toMatch(/^[a-f0-9]{64}$/);
  });
});
