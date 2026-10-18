import { Prisma } from '@prisma/client';
import { subscriptionBillingSummary } from './subscription-billing-summary.helper';

describe('subscriptionBillingSummary', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    subscription_invoices: { groupBy: jest.fn() },
    $queryRaw: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    prisma.subscription_invoices.groupBy.mockResolvedValue([
      { status: 'paid', _count: { _all: 3 } },
      { status: 'pending', _count: { _all: 4 } },
      { status: 'overdue', _count: { _all: 2 } },
      { status: 'cancelled', _count: { _all: 1 } },
    ]);
    prisma.$queryRaw.mockResolvedValue([
      {
        currency: 'KES',
        total_paid: new Prisma.Decimal('12345678.91'),
        this_month_paid: new Prisma.Decimal('200.10'),
        pending_amount: new Prisma.Decimal('55.05'),
      },
      {
        currency: 'USD',
        total_paid: new Prisma.Decimal('4.20'),
        this_month_paid: null,
        pending_amount: new Prisma.Decimal('1.00'),
      },
    ]);
  });

  it('returns authoritative counts and currency-separated exact aggregates', async () => {
    await expect(
      subscriptionBillingSummary(prisma as never, 'actor-a'),
    ).resolves.toEqual({
      totalInvoices: 10,
      paidInvoices: 3,
      pendingInvoices: 4,
      overdueInvoices: 2,
      amountsByCurrency: [
        {
          currency: 'KES',
          totalRevenue: '12345678.91',
          thisMonthRevenue: '200.10',
          pendingAmount: '55.05',
        },
        {
          currency: 'USD',
          totalRevenue: '4.20',
          thisMonthRevenue: '0.00',
          pendingAmount: '1.00',
        },
      ],
    });
    expect(prisma.subscription_invoices.groupBy).toHaveBeenCalledWith({
      by: ['status'],
      where: { tenant_id: 'tenant-a' },
      _count: { _all: true },
    });
  });

  it('binds the actor tenant into every raw ledger branch', async () => {
    await subscriptionBillingSummary(prisma as never, 'actor-a');

    const query = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values.filter((value) => value === 'tenant-a')).toHaveLength(
      3,
    );
    expect(query.strings.join(' ')).toContain("status = 'completed'");
    expect(query.strings.join(' ')).toContain('NOT EXISTS');
    expect(query.strings.join(' ')).toContain(
      "status IN ('pending', 'overdue', 'partial')",
    );
  });

  it('fails closed without an actor tenant and performs no ledger reads', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

    await expect(
      subscriptionBillingSummary(prisma as never, 'actor-a'),
    ).resolves.toEqual({
      totalInvoices: 0,
      paidInvoices: 0,
      pendingInvoices: 0,
      overdueInvoices: 0,
      amountsByCurrency: [],
    });
    expect(prisma.subscription_invoices.groupBy).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
