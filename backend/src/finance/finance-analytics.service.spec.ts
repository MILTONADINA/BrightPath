import { Test, TestingModule } from '@nestjs/testing';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceAnalyticsService', () => {
  let service: FinanceAnalyticsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    invoices: { aggregate: jest.Mock };
    payments: { aggregate: jest.Mock; groupBy: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      invoices: { aggregate: jest.fn() },
      payments: { aggregate: jest.fn(), groupBy: jest.fn() },
      $queryRaw: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceAnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceAnalyticsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('monthlyRevenue maps + chronologically re-orders the raw rows', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { month: '2026-05', revenue: '2000', invoice_count: 3, paid_count: 2 },
      { month: '2026-04', revenue: '1000', invoice_count: 1, paid_count: 1 },
    ]);
    const res = await service.monthlyRevenue(U);
    expect(res[0]).toEqual({
      month: '2026-04',
      revenue: 1000,
      invoice_count: 1,
      paid_count: 1,
    });
    expect(res[1].revenue).toBe(2000);
  });

  it('mrr computes growth from current vs previous month', async () => {
    prisma.payments.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 1500 } })
      .mockResolvedValueOnce({ _sum: { amount: 1000 } });
    const res = await service.mrr(U);
    expect(res).toEqual({
      current_mrr: 1500,
      previous_mrr: 1000,
      growth_percentage: 50,
    });
  });

  it('mrr returns 0 growth when previous month was empty', async () => {
    prisma.payments.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 500 } })
      .mockResolvedValueOnce({ _sum: { amount: null } });
    expect((await service.mrr(U)).growth_percentage).toBe(0);
  });

  it('avgInvoice rounds average + median', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { average_amount: '5000.555', median_amount: '4000', total_invoices: 10 },
    ]);
    const res = await service.avgInvoice(U);
    expect(res).toEqual({
      average_amount: 5000.56,
      median_amount: 4000,
      total_invoices: 10,
    });
  });

  it('collectionRate divides collected by invoiced', async () => {
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 10000, amount_paid: 7500 },
    });
    expect(await service.collectionRate(U)).toEqual({
      collection_rate: 75,
      total_invoiced: 10000,
      total_collected: 7500,
    });
  });

  it('collectionRate excludes a cancelled invoice from the rate denominator', async () => {
    // A cancelled invoice keeps total_amount>0 / amount_paid=0. If it counted,
    // it would inflate the denominator and understate the rate. Lock the
    // aggregate to real invoices only: [...OUTSTANDING_INVOICE_STATUSES, 'paid'].
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 8000, amount_paid: 6000 },
    });
    const res = await service.collectionRate(U);
    expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          deleted_at: null,
          status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
        },
      }),
    );
    // 'cancelled' is not in the queried status set → excluded from invoiced.
    expect([...OUTSTANDING_INVOICE_STATUSES, 'paid']).not.toContain(
      'cancelled',
    );
    // Denominator = 8000 (real invoices only), so 6000/8000 = 75%.
    expect(res.collection_rate).toBe(75);
  });

  it('paymentMethods computes per-method percentage', async () => {
    prisma.payments.groupBy.mockResolvedValueOnce([
      { payment_method: 'cash', _count: { _all: 3 }, _sum: { amount: 3000 } },
      { payment_method: 'mpesa', _count: { _all: 1 }, _sum: { amount: 1000 } },
    ]);
    const res = await service.paymentMethods(U);
    expect(res[0]).toEqual({
      method: 'cash',
      count: 3,
      total_amount: 3000,
      percentage: 75,
    });
    expect(res[1].percentage).toBe(25);
  });

  it('paymentMethods rolls up only settled (status:completed) payments', async () => {
    prisma.payments.groupBy.mockResolvedValueOnce([]);
    await service.paymentMethods(U);
    expect(prisma.payments.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, status: 'completed', deleted_at: null },
      }),
    );
  });

  it('paymentAnalytics derives pending/overdue from total - paid', async () => {
    prisma.invoices.aggregate.mockImplementation((arg: any) => {
      const st = arg.where.status;
      if (st === 'overdue')
        return Promise.resolve({ _sum: { total_amount: 3000, amount_paid: 1000 } }); // prettier-ignore
      // collected = Σ amount_paid over non-cancelled invoices (R18 ledger source)
      if (st && st.not === 'cancelled')
        return Promise.resolve({ _sum: { amount_paid: 8000 } });
      // pending = OUTSTANDING invoices (total - paid)
      return Promise.resolve({
        _sum: { total_amount: 5000, amount_paid: 1000 },
      });
    });
    prisma.payments.groupBy.mockResolvedValueOnce([
      { payment_method: 'cash', _count: { _all: 2 }, _sum: { amount: 8000 } },
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([{ days: '4.2' }]);
    const res = await service.paymentAnalytics(U);
    expect(res.total_collected).toBe(8000);
    expect(res.total_pending).toBe(4000); // 5000 - 1000
    expect(res.total_overdue).toBe(2000); // 3000 - 1000
    expect(res.avg_payment_time_days).toBe(4.2);
    expect(res.payment_method_breakdown).toEqual([
      { method: 'cash', amount: 8000, count: 2 },
    ]);
    // The method breakdown is a collected-money rollup: only settled rows.
    expect(prisma.payments.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, status: 'completed', deleted_at: null },
      }),
    );
  });

  it('every method degrades safely without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.monthlyRevenue(U)).toEqual([]);
    expect((await service.mrr(U)).current_mrr).toBe(0);
    expect((await service.avgInvoice(U)).total_invoices).toBe(0);
    expect((await service.collectionRate(U)).collection_rate).toBe(0);
    expect(await service.paymentMethods(U)).toEqual([]);
    expect((await service.paymentAnalytics(U)).total_collected).toBe(0);
  });
});
