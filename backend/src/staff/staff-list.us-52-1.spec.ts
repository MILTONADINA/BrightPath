import { StaffCoreCrudService } from './staff-core-crud.service';

/**
 * US-52.1 / FR-001 / FR-002: the staff list counts only staff the caller may
 * see (the same scope `where` drives the rows and the cohort count, one
 * snapshot), and its meta labels page_count separately from cohort_total.
 */
const TENANT = 't-1';
const AS_OF = '2026-11-10T12:00:00.000Z';

describe('US-52.1 FR-002 staff list totals', () => {
  const tx = {
    staff: { findMany: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(AS_OF) }]),
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.$queryRaw.mockResolvedValue([{ now: new Date(AS_OF) }]);
  });

  it('US-52.1 FR-001 applies the tenant and school scope to the rows and the count alike', async () => {
    tx.staff.findMany.mockResolvedValueOnce([]);
    tx.staff.count.mockResolvedValueOnce(0);
    const service = new StaffCoreCrudService(prisma as never, {} as never);

    await service.findAll({
      tenantId: TENANT,
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    });

    const rowsWhere = tx.staff.findMany.mock.calls[0][0].where;
    expect(tx.staff.count.mock.calls[0][0].where).toEqual(rowsWhere);
    expect(rowsWhere).toMatchObject({ tenant_id: TENANT, deleted_at: null });
    expect(JSON.stringify(rowsWhere)).toContain('school-a');
  });

  it('US-52.1 FR-002 labels page_count and cohort_total with as_of and scope_digest', async () => {
    tx.staff.findMany.mockResolvedValueOnce([{ id: 's-1' }, { id: 's-2' }]);
    tx.staff.count.mockResolvedValueOnce(9);
    const service = new StaffCoreCrudService(prisma as never, {} as never);

    const result = await service.findAll({
      tenantId: TENANT,
      page: 1,
      limit: 2,
    });

    expect(result.data).toHaveLength(2);
    expect(result.meta).toMatchObject({
      total: 9,
      cohort_total: 9,
      page_count: 2,
      page: 1,
      limit: 2,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
    });
    expect(result.meta.scope_digest).toMatch(/^[a-f0-9]{64}$/);
  });
});
