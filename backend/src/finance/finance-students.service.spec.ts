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
    invoices: { findFirst: jest.Mock; findMany: jest.Mock };
    payments: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: { findMany: jest.fn().mockResolvedValue([]) },
      invoices: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      payments: { findMany: jest.fn().mockResolvedValue([]) },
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

  it('getStatement sums invoiced/paid/outstanding', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 10000 },
      { total_amount: 5000 },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([{ amount: 4000 }]);
    const res = await service.getStatement(U, 's-1');
    expect(res.summary).toEqual({
      totalInvoiced: 15000,
      totalPaid: 4000,
      totalOutstanding: 11000,
    });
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
