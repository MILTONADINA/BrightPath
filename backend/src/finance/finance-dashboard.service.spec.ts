import { Test, TestingModule } from '@nestjs/testing';
import { FinanceDashboardService } from './finance-dashboard.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceDashboardService', () => {
  let service: FinanceDashboardService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: T }),
        findFirst: jest.fn(),
      },
      invoices: {
        aggregate: jest.fn().mockResolvedValue({ _sum: {} }),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenants: {
        // Two reads share this mock: the overdue cutoff needs the timezone and
        // the aggregate is narrowed to the tenant's currency.
        findUnique: jest
          .fn()
          .mockResolvedValue({ timezone: 'UTC', currency: 'KES' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceDashboardService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceDashboardService);
  });

  afterEach(() => jest.clearAllMocks());

  it('getOverdueFees sums outstanding of overdue invoices', async () => {
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 10000, amount_paid: 3000 },
    });
    prisma.invoices.count.mockResolvedValueOnce(4);
    const res = await service.getOverdueFees(U);
    expect(res).toEqual({ count: 4, total: 7000, currency: 'KES' });
    const where = prisma.invoices.count.mock.calls.at(-1)[0].where;
    // Only truly-owed statuses count as overdue — draft/cancelled/refunded/paid
    // are excluded so a voided invoice's total never inflates the KPI.
    expect(where.status).toEqual({ in: ['pending', 'partial', 'overdue'] });
    expect(where.status.in).not.toContain('cancelled');
    expect(where.status.in).not.toContain('refunded');
    expect(where.status.in).not.toContain('draft');
    expect(where.due_date.lt).toBeInstanceOf(Date);
  });

  // Locking test for the @db.Date off-by-one fix: due_date is a calendar date
  // stored at UTC midnight, so the overdue boundary must be the start of the
  // tenant-local day (not the current INSTANT). With a UTC tenant that means the
  // { lt } boundary sits exactly at UTC midnight — an invoice due TODAY is NOT
  // overdue. `new Date()` (the pre-fix code) carries the current wall-clock time.
  it('getOverdueFees uses start-of-tenant-day (not now) for the overdue cutoff', async () => {
    await service.getOverdueFees(U);
    const where = prisma.invoices.count.mock.calls.at(-1)[0].where;
    const lt: Date = where.due_date.lt;
    expect(lt.getUTCHours()).toBe(0);
    expect(lt.getUTCMinutes()).toBe(0);
    expect(lt.getUTCSeconds()).toBe(0);
    expect(lt.getUTCMilliseconds()).toBe(0);
    expect(prisma.tenants.findUnique).toHaveBeenCalled();
  });

  it('getStudentFees maps invoices to the fee shape', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i1',
        total_amount: 5000,
        due_date: null,
        status: 'pending',
        invoice_number: 'INV1',
      },
    ]);
    const res = await service.getStudentFees(U, 's1');
    expect(res[0]).toEqual({
      id: 'i1',
      amount: 5000,
      due_date: null,
      status: 'pending',
      description: 'INV1',
    });
    expect(prisma.invoices.findMany.mock.calls.at(-1)[0].where).toMatchObject({
      tenant_id: T,
      student_id: 's1',
      deleted_at: null,
    });
  });

  it('getStudentFeesDetailed adds paid + balance', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i1',
        total_amount: 5000,
        amount_paid: 2000,
        due_date: null,
        status: 'partial',
        invoice_number: 'INV1',
      },
    ]);
    const res = await service.getStudentFeesDetailed(U, 's1');
    expect(res[0]).toMatchObject({
      amount: 5000,
      amount_paid: 2000,
      balance: 3000,
    });
  });

  it('getUserOrganization returns the scoped school_id', async () => {
    prisma.profiles.findFirst.mockResolvedValueOnce({ school_id: 'org-1' });
    const res = await service.getUserOrganization(U, 'target-1');
    expect(res).toEqual({ organizationId: 'org-1' });
    expect(prisma.profiles.findFirst.mock.calls.at(-1)[0].where).toEqual({
      id: 'target-1',
      tenant_id: T,
    });
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.getOverdueFees(U)).toEqual({
      count: 0,
      total: 0,
      // null, not 'KES' — "no school" is not "zero shillings", and the portal
      // must fall back to the tenant formatter rather than assume a unit.
      currency: null,
    });
    expect(await service.getStudentFees(U, 's1')).toEqual([]);
    expect(await service.getStudentFeesDetailed(U, 's1')).toEqual([]);
    expect(await service.getUserOrganization(U, 't')).toEqual({
      organizationId: null,
    });
  });

  // invoices.currency is `String? @default("KES")` and tenants.currency is
  // `String @default("KES")`, so a tenant that switched denominations holds
  // rows in both. This aggregate summed them and returned one unitless scalar,
  // which PrincipalDashboard.tsx printed with a hard-coded "KSh".
  describe('REGRESSION: overdue total is one denomination and says which', () => {
    it('narrows the aggregate to a non-KES tenant currency', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        timezone: 'UTC',
        currency: 'NGN',
      });
      const res = await service.getOverdueFees(U);
      expect(res.currency).toBe('NGN');
      const where = prisma.invoices.count.mock.calls.at(-1)[0].where;
      expect(where.currency).toBe('NGN');
      // A non-KES scope must EXCLUDE legacy NULL rows: those are KES by the
      // column default, not "whatever this tenant uses now".
      expect(where.OR).toBeUndefined();
    });

    it('keeps legacy NULL rows for a KES tenant', async () => {
      await service.getOverdueFees(U);
      const where = prisma.invoices.count.mock.calls.at(-1)[0].where;
      expect(where.OR).toEqual([{ currency: 'KES' }, { currency: null }]);
    });

    it('subtracts with Decimal, not float', async () => {
      prisma.invoices.aggregate.mockResolvedValueOnce({
        _sum: { total_amount: '0.30', amount_paid: '0.20' },
      });
      prisma.invoices.count.mockResolvedValueOnce(1);
      // Number(0.30) - Number(0.20) === 0.09999999999999998
      expect((await service.getOverdueFees(U)).total).toBe(0.1);
    });
  });
});
