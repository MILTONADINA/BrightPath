import { Logger } from '@nestjs/common';
import { reconcileStaleSubscriptionPayments } from './payment-cleanup-subscriptions.helper';

describe('reconcileStaleSubscriptionPayments fairness', () => {
  it('reaches a completed payment after 1000 unresolved older rows', async () => {
    const oldRows = Array.from({ length: 1000 }, (_, index) => ({
      id: `old-${index}`,
      tenant_id: 'tenant-1',
      invoice_id: null,
      amount: 1,
      currency: 'USD',
      payment_method: 'card',
      payment_reference: `pending-${index}`,
    }));
    const late = {
      id: 'late-completed',
      tenant_id: 'tenant-1',
      invoice_id: null,
      amount: 25,
      currency: 'USD',
      payment_method: 'card',
      payment_reference: 'completed-late',
    };
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = { subscription_payments: { updateMany } };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(oldRows)
          .mockResolvedValueOnce([late]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };
    const providerQuery = {
      queryProviderStatus: jest.fn(
        (_method: string, reference: string | null) =>
          Promise.resolve(
            reference === 'completed-late' ? 'completed' : 'pending',
          ),
      ),
    };

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      providerQuery as never,
      new Logger('test'),
      new Date('2026-08-10T00:00:00.000Z'),
    );

    expect(prisma.subscription_payments.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.subscription_payments.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'old-0',
        tenant_id: 'tenant-1',
        status: 'pending',
      },
      data: { updated_at: expect.any(Date) },
    });
    expect(
      prisma.subscription_payments.updateMany.mock.calls[0][0].data,
    ).not.toHaveProperty('status');
    expect(providerQuery.queryProviderStatus).toHaveBeenCalledWith(
      'card',
      'completed-late',
    );
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'late-completed',
        tenant_id: 'tenant-1',
        status: 'pending',
      },
      data: expect.objectContaining({ status: 'completed' }),
    });
  });

  it.each(['paid', 'cancelled', 'void', 'refunded'])(
    'marks late cash refund_required without resurrecting a %s invoice',
    async (invoiceStatus) => {
      const payment = {
        id: 'late-cash',
        tenant_id: 'tenant-1',
        invoice_id: 'invoice-1',
        amount: 25,
        currency: 'USD',
        payment_method: 'card',
        payment_reference: 'captured-late',
      };
      const paymentUpdate = jest
        .fn()
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 1 });
      const invoiceUpdate = jest.fn().mockResolvedValue({ count: 1 });
      const aggregate = jest.fn().mockResolvedValue({ _sum: { amount: 25 } });
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'invoice-1' }]),
        subscription_payments: {
          updateMany: paymentUpdate,
          aggregate,
        },
        subscription_invoices: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'invoice-1',
            total_amount: 25,
            currency: 'USD',
            status: invoiceStatus,
          }),
          updateMany: invoiceUpdate,
        },
      };
      const prisma = {
        subscription_payments: {
          findMany: jest
            .fn()
            .mockResolvedValueOnce([payment])
            .mockResolvedValueOnce([]),
          updateMany: jest.fn(),
        },
        $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
      };
      const providerQuery = {
        queryProviderStatus: jest.fn().mockResolvedValue('completed'),
      };

      await reconcileStaleSubscriptionPayments(
        prisma as never,
        providerQuery as never,
        new Logger('test'),
        new Date('2026-08-10T00:00:00.000Z'),
      );

      expect(paymentUpdate).toHaveBeenNthCalledWith(2, {
        where: {
          id: 'late-cash',
          tenant_id: 'tenant-1',
          status: 'completed',
        },
        data: expect.objectContaining({ status: 'refund_required' }),
      });
      expect(aggregate).not.toHaveBeenCalled();
      expect(invoiceUpdate).not.toHaveBeenCalled();
    },
  );
});
