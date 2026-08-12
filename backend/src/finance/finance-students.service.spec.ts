import { Test, TestingModule } from '@nestjs/testing';
import { FinanceStudentsService } from './finance-students.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceStudentsService', () => {
  let service: FinanceStudentsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findMany: jest.Mock; count: jest.Mock };
    invoices: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      aggregate: jest.Mock;
    };
    payments: { findMany: jest.Mock; count: jest.Mock; aggregate: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      invoices: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { total_amount: 0, amount_paid: 0 } }),
      },
      payments: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceStudentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceStudentsService);
  });

  afterEach(() => jest.clearAllMocks());

  const stu = (over = {}) => ({
    id: 's-1',
    admission_number: 'A1',
    first_name: 'Ada',
    last_name: 'Lovelace',
    profiles: {
      id: 'p-1',
      full_name: 'Ada L',
      email: 'a@x.com',
      school_id: 'sc-1',
    },
    ...over,
  });

  it('listBasic maps to StudentBasicInfo', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    const res = await service.listBasic(U);
    expect(res).toEqual([
      { id: 's-1', admission_number: 'A1', profiles: { full_name: 'Ada L' } },
    ]);
  });

  it('listBasic falls back to first+last name when no profile', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu({ profiles: null })]);
    const res = await service.listBasic(U);
    expect(res[0].profiles.full_name).toBe('Ada Lovelace');
  });

  it('listForStatements includes email + school_id', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    const res = await service.listForStatements(U);
    expect(res.data[0].profiles).toEqual({
      full_name: 'Ada L',
      email: 'a@x.com',
      school_id: 'sc-1',
    });
  });

  it('listForStatements returns an authoritative first-page cursor past the old cap', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    prisma.students.count.mockResolvedValueOnce(2050);

    const res = await service.listForStatements(U, 1, 100);

    expect(res.data).toHaveLength(1);
    expect(res.meta).toEqual({
      total: 2050,
      page: 1,
      limit: 100,
      hasMore: true,
    });
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );
  });

  it('listForStatements honours an explicit limit and preserves empty pages', async () => {
    prisma.students.count.mockResolvedValueOnce(40);
    const page = await service.listForStatements(U, 2, 37);
    expect(page.data).toEqual([]);
    expect(page.meta).toEqual({
      total: 40,
      page: 2,
      limit: 37,
      hasMore: false,
    });
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 37, take: 37 }),
    );
  });

  it('listForStatements preserves a single-page result', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    prisma.students.count.mockResolvedValueOnce(1);
    await expect(service.listForStatements(U, 1, 100)).resolves.toEqual({
      data: [
        {
          id: 's-1',
          admission_number: 'A1',
          profiles: {
            full_name: 'Ada L',
            email: 'a@x.com',
            school_id: 'sc-1',
          },
        },
      ],
      meta: { total: 1, page: 1, limit: 100, hasMore: false },
    });
  });

  it('search builds an OR over name/admission + clamps limit', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    await service.search(U, 'ada', 999);
    const args = prisma.students.findMany.mock.calls.at(-1)[0];
    expect(args.where.OR).toHaveLength(3);
    expect(args.take).toBe(50);
  });

  it('search short-circuits an empty query', async () => {
    expect(await service.search(U, '   ', 10)).toEqual([]);
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('getInvoiceTenant returns the scoped tenant or null', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({ tenant_id: T });
    expect(await service.getInvoiceTenant(U, 'inv-1')).toEqual({
      tenant_id: T,
    });
    expect(prisma.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null }),
      }),
    );
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    expect(await service.getInvoiceTenant(U, 'inv-x')).toEqual({
      tenant_id: null,
    });
  });

  it('getInvoiceStudentProfile scopes by tenant', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      id: 'inv-1',
      students: {},
    });
    await service.getInvoiceStudentProfile(U, 'inv-1');
    expect(prisma.invoices.findFirst.mock.calls.at(-1)[0].where).toMatchObject({
      id: 'inv-1',
      tenant_id: T,
    });
  });

  it('getStatement sums invoiced/paid/outstanding from the unbounded aggregates', async () => {
    // The display list is take:100-capped, so totalInvoiced is taken from the
    // unbounded invoices aggregate (R62), not the raw display-row sum.
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 10000 },
      { total_amount: 5000 },
    ]);
    // totalInvoiced AND totalPaid both come from the invoice ledger aggregate.
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 15000, amount_paid: 4000 },
    });
    prisma.payments.findMany.mockResolvedValueOnce([
      { amount: 4000, status: 'completed' },
      { amount: 9999, status: 'pending' },
    ]);
    const res = await service.getStatement(U, 's-1');
    expect(res.data.summary).toEqual({
      totalInvoiced: 15000,
      totalPaid: 4000,
      totalOutstanding: 11000,
    });
  });

  it('getStatement totalInvoiced is unbounded — the take:100 display cap cannot truncate it (R62)', async () => {
    // Display array holds only the 100 most-recent rows (here, two summing 9000),
    // but the student has >100 lifetime invoices totalling 250000. totalInvoiced
    // MUST follow the aggregate, not the capped array, so the balance is correct.
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 6000 },
      { total_amount: 3000 },
    ]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 250000, amount_paid: 100000 },
    });
    prisma.payments.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatement(U, 's-1');
    // totalInvoiced aggregate excludes voided/draft invoices so a written-off
    // one can't inflate the student's outstanding balance.
    expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          student_id: 's-1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'refunded', 'draft'] },
        },
        _sum: { total_amount: true, amount_paid: true },
      }),
    );
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 's-1', deleted_at: null },
      }),
    );
    expect(res.data.summary).toEqual({
      totalInvoiced: 250000,
      totalPaid: 100000,
      totalOutstanding: 150000,
    });
  });

  it('getStatement follows the invoice ledger, so a refund re-opens the balance (R18)', async () => {
    // A payment of 10000 was refunded via the manual workflow: it decremented
    // invoice.amount_paid to 6000 but left the payment row status 'completed'.
    // The OLD code summed 'completed' payments (10000) and reported 0 owed; the
    // ledger aggregate (amount_paid 6000) correctly reports 4000 still owed.
    prisma.invoices.findMany.mockResolvedValueOnce([{ total_amount: 10000 }]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 10000, amount_paid: 6000 },
    });
    prisma.payments.findMany.mockResolvedValueOnce([
      { amount: 10000, status: 'completed' }, // still 'completed' post-refund
    ]);
    const res = await service.getStatement(U, 's-1');
    // totalPaid must NOT sum the payment rows (that would show 0 owed).
    expect(prisma.payments.aggregate).not.toHaveBeenCalled();
    expect(res.data.summary).toEqual({
      totalInvoiced: 10000,
      totalPaid: 6000,
      totalOutstanding: 4000,
    });
  });

  it('getStatement treats null aggregates as zero invoiced/paid', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([{ total_amount: 8000 }]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 8000, amount_paid: null },
    });
    prisma.payments.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatement(U, 's-1');
    expect(res.data.summary.totalPaid).toBe(0);
    expect(res.data.summary.totalOutstanding).toBe(8000);
  });

  it('getStatement treats a null invoiced aggregate as zero invoiced', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: null, amount_paid: 0 },
    });
    prisma.payments.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatement(U, 's-1');
    expect(res.data.summary.totalInvoiced).toBe(0);
    expect(res.data.summary.totalOutstanding).toBe(0);
  });

  it('getStatement paginates both ledgers and reports hasMore from the longer one', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([{ id: 'invoice-100' }]);
    prisma.payments.findMany.mockResolvedValueOnce([{ id: 'payment-100' }]);
    prisma.invoices.count.mockResolvedValueOnce(250);
    prisma.payments.count.mockResolvedValueOnce(40);

    const res = await service.getStatement(U, 's-1', 1, 100);

    expect(res.meta).toEqual({
      total: 250,
      page: 1,
      limit: 100,
      hasMore: true,
    });
    expect(res.data.invoices).toEqual([{ id: 'invoice-100' }]);
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 0, take: 100 }),
    );
  });

  it('getStatement honours a caller limit on an empty last page', async () => {
    prisma.invoices.count.mockResolvedValueOnce(37);
    prisma.payments.count.mockResolvedValueOnce(0);
    const res = await service.getStatement(U, 's-1', 2, 25);
    expect(res.data.invoices).toEqual([]);
    expect(res.data.payments).toEqual([]);
    expect(res.meta).toEqual({ total: 37, page: 2, limit: 25, hasMore: false });
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ skip: 25, take: 25 }),
    );
  });

  it('every method degrades safely without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.listBasic(U)).toEqual([]);
    expect((await service.listForStatements(U)).data).toEqual([]);
    expect(await service.search(U, 'x')).toEqual([]);
    expect(await service.getInvoiceTenant(U, 'i')).toEqual({ tenant_id: null });
    expect(await service.getInvoiceStudentProfile(U, 'i')).toBeNull();
    expect(
      (await service.getStatement(U, 's')).data.summary.totalInvoiced,
    ).toBe(0);
  });
});
