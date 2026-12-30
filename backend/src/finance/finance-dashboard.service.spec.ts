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
      // No poisoned relations and no ledger allocations in these fixtures.
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    prisma.$transaction = jest.fn((operation: (tx: unknown) => unknown) =>
      operation(prisma),
    );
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
    expect(res).toEqual({ count: 4, total: '7000.00', currency: 'KES' });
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
    prisma.invoices.count.mockResolvedValueOnce(1);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i1',
        total_amount: '5000.00',
        currency: 'ngn',
        created_at: new Date(),
        due_date: null,
        status: 'pending',
        invoice_number: 'INV1',
      },
    ]);
    const res = await service.getStudentFees(U, 's1');
    expect(res.data[0]).toEqual({
      id: 'i1',
      amount: '5000.00',
      currency: 'NGN',
      due_date: null,
      status: 'pending',
      description: 'INV1',
    });
    expect(prisma.invoices.findMany.mock.calls.at(-1)[0].where).toMatchObject({
      tenant_id: T,
      student_id: 's1',
      deleted_at: null,
    });
    expect(res.meta).toMatchObject({ total: 1, hasMore: false });
  });

  it('getStudentFeesDetailed subtracts Decimal exactly and carries row currency', async () => {
    prisma.invoices.count.mockResolvedValueOnce(1);
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i1',
        total_amount: '100.30',
        amount_paid: '100.20',
        currency: 'USD',
        created_at: new Date(),
        due_date: null,
        status: 'partial',
        invoice_number: 'INV1',
      },
    ]);
    const res = await service.getStudentFeesDetailed(U, 's1');
    expect(res.data[0]).toMatchObject({
      amount: '100.30',
      amount_paid: '100.20',
      balance: '0.10',
      currency: 'USD',
    });
  });

  it('returns an advancing bounded cursor page instead of a hidden take-200 cap', async () => {
    prisma.invoices.count.mockResolvedValueOnce(3);
    prisma.invoices.findMany.mockResolvedValueOnce(
      ['i3', 'i2', 'i1'].map((id) => ({
        id,
        total_amount: '1.00',
        amount_paid: '0.00',
        currency: 'KES',
        due_date: new Date(),
        created_at: new Date(),
        status: 'pending',
        invoice_number: id,
      })),
    );
    const res = await service.getStudentFees(U, 's1', 2);
    expect(res.data.map((row) => row.id)).toEqual(['i3', 'i2']);
    expect(res.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
    expect(res.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.invoices.findMany.mock.calls[0][0].take).toBe(3);
  });

  it('getUserOrganization returns the scoped school_id', async () => {
    prisma.profiles.findFirst.mockResolvedValueOnce({ school_id: 'org-1' });
    const res = await service.getUserOrganization(U, 'target-1', {
      tenantWide: false,
      organizationIds: ['org-1'],
    });
    expect(res).toEqual({ organizationId: 'org-1' });
    expect(prisma.profiles.findFirst.mock.calls.at(-1)[0].where).toEqual({
      id: 'target-1',
      tenant_id: T,
      school_id: { in: ['org-1'] },
      OR: [{ organization_id: null }, { organization_id: { in: ['org-1'] } }],
    });
  });

  it('degrades without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.getOverdueFees(U)).toEqual({
      count: 0,
      total: '0.00',
      // null, not 'KES' — "no school" is not "zero shillings", and the portal
      // must fall back to the tenant formatter rather than assume a unit.
      currency: null,
    });
    expect(await service.getStudentFees(U, 's1')).toEqual({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
    expect(await service.getStudentFeesDetailed(U, 's1')).toEqual({
      data: [],
      meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
    });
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
      expect(where.currency).toEqual({
        equals: 'NGN',
        mode: 'insensitive',
      });
      // A non-KES scope must EXCLUDE legacy NULL rows: those are KES by the
      // column default, not "whatever this tenant uses now".
      expect(where.OR).toBeUndefined();
    });

    it('never folds legacy NULL rows into a KES tenant total (FR-009)', async () => {
      await service.getOverdueFees(U);
      const where = prisma.invoices.count.mock.calls.at(-1)[0].where;
      expect(where.currency).toEqual({ equals: 'KES', mode: 'insensitive' });
      expect(where.OR).toBeUndefined();
    });

    it('subtracts with Decimal, not float', async () => {
      prisma.invoices.aggregate.mockResolvedValueOnce({
        _sum: { total_amount: '0.30', amount_paid: '0.20' },
      });
      prisma.invoices.count.mockResolvedValueOnce(1);
      // Number(0.30) - Number(0.20) === 0.09999999999999998
      expect((await service.getOverdueFees(U)).total).toBe('0.10');
    });
  });
});
