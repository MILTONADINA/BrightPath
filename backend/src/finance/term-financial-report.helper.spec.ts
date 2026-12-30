import { Prisma } from '@prisma/client';
import { loadTermFinancialReport } from './term-financial-report.helper';

const invoiceIds = {
  first: '00000000-0000-4000-8000-000000000001',
  second: '00000000-0000-4000-8000-000000000002',
  third: '00000000-0000-4000-8000-000000000003',
};

const invoice = (id: string, day: number) => ({
  id,
  invoice_number: `INV-${id}`,
  total_amount: new Prisma.Decimal('100.00'),
  amount_paid: new Prisma.Decimal('40.00'),
  status: 'partial',
  student_id: `student-${id}`,
  due_date: new Date('2026-08-31T00:00:00Z'),
  created_at: new Date(`2026-08-${String(day).padStart(2, '0')}T10:00:00Z`),
  students: {
    first_name: 'Ada',
    last_name: id,
    admission_number: `ADM-${id}`,
  },
});

describe('loadTermFinancialReport', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    invoices: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.invoices.count.mockResolvedValue(5000);
    prisma.invoices.findFirst.mockResolvedValue({ id: invoiceIds.first });
    prisma.invoices.groupBy.mockResolvedValue([
      {
        status: 'partial',
        currency: 'KES',
        _sum: {
          total_amount: new Prisma.Decimal('500000.00'),
          amount_paid: new Prisma.Decimal('200000.00'),
        },
        _count: { _all: 5000 },
      },
    ]);
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'KES' });
    prisma.$queryRaw.mockImplementation((sql: Prisma.Sql) =>
      Promise.resolve(
        sql.text.includes('AS generation')
          ? [{ generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' }]
          : [],
      ),
    );
    prisma.$transaction.mockImplementation(
      (operation: (tx: typeof prisma) => unknown) => operation(prisma),
    );
  });

  it('pairs term-wide aggregates with an honest stable detail page', async () => {
    prisma.invoices.findMany.mockResolvedValue([
      invoice(invoiceIds.third, 3),
      invoice(invoiceIds.second, 2),
      invoice(invoiceIds.first, 1),
    ]);

    const result = await loadTermFinancialReport(
      prisma as never,
      'actor-a',
      'term-a',
      { tenantWide: false, organizationIds: ['school-a'] },
      { limit: 2 },
    );

    expect(result).toMatchObject({
      totalExpected: '500000.00',
      totalCollected: '200000.00',
      pendingCount: 5000,
      invoices: [
        { id: invoiceIds.third, due_date: '2026-08-31' },
        { id: invoiceIds.second, due_date: '2026-08-31' },
      ],
      meta: { total: 5000, limit: 2, hasMore: true },
    });
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-a',
          term_id: 'term-a',
          AND: expect.any(Array),
        }),
        take: 3,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
      timeout: 10_000,
    });
  });

  it.each(['missing invoice relation', 'cross-tenant invoice relation'])(
    'fails before term metadata/materialization for a %s beyond the page',
    async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        {
          generation: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
          poisoned_relation: true,
        },
      ]);

      await expect(
        loadTermFinancialReport(
          prisma as never,
          'actor-a',
          'term-a',
          undefined,
          {
            limit: 1,
          },
        ),
      ).rejects.toThrow(
        'Term financial report relation ownership could not be established',
      );
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
      expect(prisma.invoices.count).not.toHaveBeenCalled();
      expect(prisma.invoices.groupBy).not.toHaveBeenCalled();
    },
  );

  it('uses the first unseen row as the next page boundary', async () => {
    prisma.invoices.findMany
      .mockResolvedValueOnce([
        invoice(invoiceIds.third, 3),
        invoice(invoiceIds.second, 2),
        invoice(invoiceIds.first, 1),
      ])
      .mockResolvedValueOnce([invoice(invoiceIds.first, 1)]);
    const first = await loadTermFinancialReport(
      prisma as never,
      'actor-a',
      'term-a',
      undefined,
      { limit: 2 },
    );
    const second = await loadTermFinancialReport(
      prisma as never,
      'actor-a',
      'term-a',
      undefined,
      { limit: 2, after: first.meta.nextCursor! },
    );

    expect(second.invoices).toEqual([
      expect.objectContaining({ id: invoiceIds.first }),
    ]);
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: invoiceIds.first }, skip: 0 }),
    );
  });

  it('rejects malformed cursor IDs before any database lookup', async () => {
    const malformed = Buffer.from(
      JSON.stringify({
        version: 1,
        kind: 'report-generation',
        id: 'not-a-uuid',
        position: 'at',
        generation: 'a'.repeat(32),
      }),
    ).toString('base64url');

    await expect(
      loadTermFinancialReport(prisma as never, 'actor-a', 'term-a', undefined, {
        after: malformed,
      }),
    ).rejects.toMatchObject({ status: 400 });

    expect(prisma.invoices.findFirst).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });

  it('rejects an anchor outside the exact tenant, term, and organization scope', async () => {
    const actorScope = {
      tenantWide: false,
      organizationIds: ['00000000-0000-4000-8000-000000000301'],
    };
    prisma.invoices.findFirst.mockResolvedValue(null);
    const cursor = Buffer.from(
      JSON.stringify({
        version: 1,
        kind: 'report-generation',
        id: invoiceIds.first,
        position: 'at',
        generation: 'a'.repeat(32),
      }),
    ).toString('base64url');

    await expect(
      loadTermFinancialReport(
        prisma as never,
        'actor-a',
        'term-a',
        actorScope,
        { after: cursor },
      ),
    ).rejects.toMatchObject({ status: 400 });

    expect(prisma.invoices.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        id: invoiceIds.first,
        tenant_id: 'tenant-a',
        term_id: 'term-a',
        deleted_at: null,
        status: { in: ['pending', 'partial', 'overdue', 'paid'] },
        AND: expect.arrayContaining([
          {
            students: {
              is: {
                organization_id: { in: actorScope.organizationIds },
              },
            },
          },
        ]),
      }),
      select: { id: true },
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });

  it('rejects a continuation when any report-visible value changed', async () => {
    prisma.invoices.findMany.mockResolvedValue([
      invoice(invoiceIds.third, 3),
      invoice(invoiceIds.second, 2),
      invoice(invoiceIds.first, 1),
    ]);
    const first = await loadTermFinancialReport(
      prisma as never,
      'actor-a',
      'term-a',
      undefined,
      { limit: 2 },
    );
    prisma.$queryRaw.mockResolvedValueOnce([
      { generation: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' },
    ]);

    await expect(
      loadTermFinancialReport(prisma as never, 'actor-a', 'term-a', undefined, {
        limit: 2,
        after: first.meta.nextCursor!,
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.invoices.findMany).toHaveBeenCalledTimes(1);
  });

  it('does not enumerate any term when actor tenant scope is absent', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

    await expect(
      loadTermFinancialReport(prisma as never, 'actor-a', 'term-a'),
    ).resolves.toMatchObject({
      totalExpected: '0.00',
      invoices: [],
      meta: { total: 0, hasMore: false },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.invoices.findMany).not.toHaveBeenCalled();
  });
});
