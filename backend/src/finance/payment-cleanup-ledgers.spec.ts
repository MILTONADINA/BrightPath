import { PaymentCleanupCoreService } from './payment-cleanup-core.service';

describe('Payment cleanup ledger coverage', () => {
  const staleFeePayment = {
    id: 'fee-pay-1',
    tenant_id: 'tenant-1',
    payment_reference: 'checkout-1',
    payment_method: 'mpesa',
    created_at: new Date('2026-01-01'),
    metadata: {},
    invoice_id: 'fee-invoice-1',
    amount: 100,
  };

  it('loads the payment tenant merchant config before querying its provider', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: staleFeePayment.id }]),
      payments: { findMany: jest.fn().mockResolvedValue([staleFeePayment]) },
      subscription_payments: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const providerQuery = {
      queryProviderStatus: jest.fn().mockResolvedValue('pending'),
    };
    const resolver = { applyResolutions: jest.fn() };
    const tenantConfig = {
      is_enabled: true,
      consumer_key: 'tenant-key',
      consumer_secret: 'tenant-secret',
    };
    const gateways = {
      getForTenant: jest.fn().mockResolvedValue(tenantConfig),
    };
    const cleanup = new (PaymentCleanupCoreService as any)(
      prisma,
      providerQuery,
      resolver,
      gateways,
    );

    await cleanup.handleStalePendingPayments();

    expect(gateways.getForTenant).toHaveBeenCalledWith('tenant-1', 'mpesa');
    expect(providerQuery.queryProviderStatus).toHaveBeenCalledWith(
      'mpesa',
      'checkout-1',
      tenantConfig,
    );
  });

  it('reconciles a stale completed subscription payment from its own ledger', async () => {
    const subscriptionUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const invoiceUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'sub-invoice-1' }]),
      subscription_payments: {
        updateMany: subscriptionUpdate,
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 25 } }),
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'sub-invoice-1',
          total_amount: 25,
          currency: 'USD',
          status: 'open',
        }),
        updateMany: invoiceUpdate,
      },
    };
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      payments: { findMany: jest.fn().mockResolvedValue([]) },
      subscription_payments: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'sub-pay-1',
            tenant_id: 'tenant-1',
            invoice_id: 'sub-invoice-1',
            amount: 25,
            currency: 'USD',
            payment_method: 'card',
            payment_reference: 'pi_sub_1',
            created_at: new Date('2026-01-01'),
          },
        ]),
      },
      $transaction: jest.fn((callback: (client: unknown) => unknown) =>
        callback(tx),
      ),
    };
    const providerQuery = {
      queryProviderStatus: jest.fn().mockResolvedValue('completed'),
    };
    const resolver = { applyResolutions: jest.fn() };
    const gateways = { getForTenant: jest.fn() };
    const cleanup = new (PaymentCleanupCoreService as any)(
      prisma,
      providerQuery,
      resolver,
      gateways,
    );

    await cleanup.handleStalePendingPayments();

    expect(providerQuery.queryProviderStatus).toHaveBeenCalledWith(
      'card',
      'pi_sub_1',
    );
    expect(subscriptionUpdate).toHaveBeenCalledWith({
      where: {
        id: 'sub-pay-1',
        tenant_id: 'tenant-1',
        status: 'pending',
      },
      data: expect.objectContaining({ status: 'completed' }),
    });
    expect(invoiceUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'sub-invoice-1', tenant_id: 'tenant-1' },
        data: expect.objectContaining({ status: 'paid' }),
      }),
    );
  });
});
