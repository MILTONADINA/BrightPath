import { Test, TestingModule } from '@nestjs/testing';
import { FinanceStudentsService } from './finance-students.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceStudentsService', () => {
  let service: FinanceStudentsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findMany: jest.Mock };
    invoices: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      aggregate: jest.Mock;
    };
    payments: { findMany: jest.Mock; aggregate: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      invoices: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _sum: { total_amount: 0 } }),
      },
      payments: {
        findMany: jest.fn().mockResolvedValue([]),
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
    expect(res[0].profiles).toEqual({
      full_name: 'Ada L',
      email: 'a@x.com',
      school_id: 'sc-1',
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
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 15000 },
    });
    // The display list may carry mixed-status rows, but totalPaid is taken from
    // the status:'completed' aggregate (R9-06), not the raw row sum.
    prisma.payments.findMany.mockResolvedValueOnce([
      { amount: 4000, status: 'completed' },
      { amount: 9999, status: 'pending' },
    ]);
    prisma.payments.aggregate.mockResolvedValueOnce({ _sum: { amount: 4000 } });
    const res = await service.getStatement(U, 's-1');
    expect(res.summary).toEqual({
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
      _sum: { total_amount: 250000 },
    });
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.payments.aggregate.mockResolvedValueOnce({
      _sum: { amount: 100000 },
    });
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
        _sum: { total_amount: true },
      }),
    );
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 's-1', deleted_at: null },
      }),
    );
    expect(res.summary).toEqual({
      totalInvoiced: 250000,
      totalPaid: 100000,
      totalOutstanding: 150000,
    });
  });

  it('getStatement excludes pending/failed/refunded payments from totalPaid (R9-06)', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([{ total_amount: 10000 }]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 10000 },
    });
    // Raw rows include a pending + refunded + failed amount that must NOT count.
    prisma.payments.findMany.mockResolvedValueOnce([
      { amount: 6000, status: 'completed' },
      { amount: 5000, status: 'pending' },
      { amount: 3000, status: 'refunded' },
      { amount: 2000, status: 'failed' },
    ]);
    // The aggregate is filtered to status:'completed' → only 6000 settled.
    prisma.payments.aggregate.mockResolvedValueOnce({ _sum: { amount: 6000 } });
    const res = await service.getStatement(U, 's-1');
    expect(prisma.payments.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          student_id: 's-1',
          status: 'completed',
          deleted_at: null,
        },
        _sum: { amount: true },
      }),
    );
    expect(res.summary).toEqual({
      totalInvoiced: 10000,
      totalPaid: 6000,
      totalOutstanding: 4000,
    });
  });

  it('getStatement treats null aggregates as zero invoiced/paid', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([{ total_amount: 8000 }]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 8000 },
    });
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.payments.aggregate.mockResolvedValueOnce({ _sum: { amount: null } });
    const res = await service.getStatement(U, 's-1');
    expect(res.summary.totalPaid).toBe(0);
    expect(res.summary.totalOutstanding).toBe(8000);
  });

  it('getStatement treats a null invoiced aggregate as zero invoiced', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: null },
    });
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.payments.aggregate.mockResolvedValueOnce({ _sum: { amount: 0 } });
    const res = await service.getStatement(U, 's-1');
    expect(res.summary.totalInvoiced).toBe(0);
    expect(res.summary.totalOutstanding).toBe(0);
  });

  it('every method degrades safely without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.listBasic(U)).toEqual([]);
    expect(await service.listForStatements(U)).toEqual([]);
    expect(await service.search(U, 'x')).toEqual([]);
    expect(await service.getInvoiceTenant(U, 'i')).toEqual({ tenant_id: null });
    expect(await service.getInvoiceStudentProfile(U, 'i')).toBeNull();
    expect((await service.getStatement(U, 's')).summary.totalInvoiced).toBe(0);
  });
});
