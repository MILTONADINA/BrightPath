import { Test } from '@nestjs/testing';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * US-52.1 / FR-001 / FR-002: the assessment list page and its cohort count
 * come from one snapshot under the same tenant predicate, and meta labels
 * page_count separately from cohort_total.
 */
const AS_OF = '2026-11-10T07:00:00.000Z';

describe('US-52.1 FR-002 assessment list totals', () => {
  const prisma: any = {
    assessments: { findMany: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(AS_OF) }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };

  let service: GradesAssessmentsListService;

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([{ now: new Date(AS_OF) }]);
    const module = await Test.createTestingModule({
      providers: [
        GradesAssessmentsListService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAssessmentsListService);
  });

  it('US-52.1 FR-001 rows and the count carry the same tenant predicate', async () => {
    prisma.assessments.findMany.mockResolvedValueOnce([]);
    prisma.assessments.count.mockResolvedValueOnce(0);

    await service.listForPortal('tenant-a', undefined, undefined, 1, 25);

    const rowsWhere = prisma.assessments.findMany.mock.calls[0][0].where;
    expect(prisma.assessments.count.mock.calls[0][0].where).toEqual(rowsWhere);
    expect(rowsWhere).toEqual({ tenant_id: 'tenant-a' });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('US-52.1 FR-002 page_count is this page and cohort_total is the snapshot count', async () => {
    prisma.assessments.findMany.mockResolvedValueOnce([{ id: 'a1' }]);
    prisma.assessments.count.mockResolvedValueOnce(4);

    const result = await service.listForPortal(
      'tenant-a',
      undefined,
      undefined,
      1,
      1,
    );

    expect(result.data).toEqual([{ id: 'a1' }]);
    expect(result.meta).toMatchObject({
      total: 4,
      cohort_total: 4,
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
