import { Prisma } from '@prisma/client';
import { loadTermFinancialReport } from './term-financial-report.helper';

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
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.invoices.count.mockResolvedValue(5000);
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
    prisma.$transaction.mockImplementation(
      (operation: (tx: typeof prisma) => unknown) => operation(prisma),
    );
  });

  it('pairs term-wide aggregates with an honest stable detail page', async () => {
    prisma.invoices.findMany.mockResolvedValue([
      invoice('i3', 3),
      invoice('i2', 2),
      invoice('i1', 1),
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
        { id: 'i3', due_date: '2026-08-31' },
        { id: 'i2', due_date: '2026-08-31' },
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

  it('uses the first unseen row as the next page boundary', async () => {
    prisma.invoices.findMany
      .mockResolvedValueOnce([
        invoice('i3', 3),
        invoice('i2', 2),
        invoice('i1', 1),
      ])
      .mockResolvedValueOnce([invoice('i1', 1)]);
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

    expect(second.invoices).toEqual([expect.objectContaining({ id: 'i1' })]);
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'i1' }, skip: 0 }),
    );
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
