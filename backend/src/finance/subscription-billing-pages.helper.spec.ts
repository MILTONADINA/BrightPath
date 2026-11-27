import { Prisma } from '@prisma/client';
import {
  subscriptionInvoicePage,
  subscriptionPaymentPage,
} from './subscription-billing-pages.helper';

const when = (day: number) =>
  new Date(`2026-08-${String(day).padStart(2, '0')}T10:00:00Z`);

const invoice = (id: string, day: number) => ({
  id,
  tenant_id: 'tenant-a',
  invoice_number: `SUB-${id}`,
  amount: new Prisma.Decimal('10.00'),
  total_amount: new Prisma.Decimal('12.50'),
  currency: 'KES',
  status: 'pending',
  due_date: when(day),
  paid_at: null,
  created_at: when(day),
  billing_period_start: when(1),
  billing_period_end: when(28),
});

const payment = (id: string, day: number) => ({
  id,
  invoice_id: `invoice-${id}`,
  tenant_id: 'tenant-a',
  amount: new Prisma.Decimal('12345678.91'),
  currency: 'KES',
  payment_method: 'bank_transfer',
  payment_reference: `REF-${id}`,
  status: 'completed',
  processed_at: when(day),
  created_at: when(day),
});

describe('subscription billing cursor pages', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    subscription_invoices: { findMany: jest.fn(), count: jest.fn() },
    subscription_payments: { findMany: jest.fn(), count: jest.fn() },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
  });

  it('advances invoice pages with a stable cursor and exact money strings', async () => {
    prisma.subscription_invoices.findMany
      .mockResolvedValueOnce([
        invoice('i3', 3),
        invoice('i2', 2),
        invoice('i1', 1),
      ])
      .mockResolvedValueOnce([invoice('i1', 1)]);
    prisma.subscription_invoices.count.mockResolvedValue(3);

    const first = await subscriptionInvoicePage(prisma as never, 'actor-a', {
      limit: 2,
    });
    expect(first).toMatchObject({
      data: [
        { id: 'i3', amount: '12.50', currency: 'KES' },
        { id: 'i2', amount: '12.50', currency: 'KES' },
      ],
      meta: { total: 3, limit: 2, hasMore: true },
    });
    expect(prisma.subscription_invoices.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { tenant_id: 'tenant-a' },
        take: 3,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      }),
    );

    const second = await subscriptionInvoicePage(prisma as never, 'actor-a', {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(second).toMatchObject({
      data: [{ id: 'i1' }],
      meta: { total: 3, limit: 2, hasMore: false, nextCursor: null },
    });
    expect(prisma.subscription_invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ cursor: { id: 'i1' }, skip: 0, take: 3 }),
    );
  });

  it('scopes and filters payment pages without losing decimal precision', async () => {
    prisma.subscription_payments.findMany.mockResolvedValue([payment('p1', 1)]);
    prisma.subscription_payments.count.mockResolvedValue(1);

    const result = await subscriptionPaymentPage(prisma as never, 'actor-a', {
      limit: 100,
      status: 'completed',
    });

    expect(result.data[0]).toMatchObject({
      id: 'p1',
      amount: '12345678.91',
      currency: 'KES',
    });
    expect(prisma.subscription_payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-a', status: 'completed' },
        take: 101,
      }),
    );
    expect(prisma.subscription_payments.count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', status: 'completed' },
    });
  });

  it('returns honest empty pages and never enumerates when actor scope is absent', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

    await expect(
      subscriptionInvoicePage(prisma as never, 'actor-a', { limit: 20 }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
    await expect(
      subscriptionPaymentPage(prisma as never, 'actor-a', { limit: 20 }),
    ).resolves.toEqual({
      data: [],
      meta: { total: 0, limit: 20, hasMore: false, nextCursor: null },
    });
    expect(prisma.subscription_invoices.findMany).not.toHaveBeenCalled();
    expect(prisma.subscription_payments.findMany).not.toHaveBeenCalled();
  });
});
