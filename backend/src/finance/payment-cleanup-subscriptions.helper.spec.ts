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

describe('reconcileStaleSubscriptionPayments failure isolation', () => {
  const OLDER_THAN = new Date('2026-08-10T00:00:00.000Z');

  const makePayment = (over: Partial<Record<string, unknown>> = {}) => ({
    id: 'pay-1',
    tenant_id: 'tenant-1',
    invoice_id: null,
    amount: '25.00',
    currency: 'USD',
    payment_method: 'card',
    payment_reference: 'ref-1',
    ...over,
  });

  const makeLogger = () => ({ error: jest.fn() });

  it('defers the row and keeps it pending when the provider query throws', async () => {
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([makePayment()])
          .mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn(),
    };
    const providerQuery = {
      queryProviderStatus: jest
        .fn()
        .mockRejectedValue(new Error('gateway timeout')),
    };
    const logger = makeLogger();

    await expect(
      reconcileStaleSubscriptionPayments(
        prisma as never,
        providerQuery as never,
        logger as never,
        OLDER_THAN,
      ),
    ).resolves.toBeUndefined();

    // A provider outage must NOT be settled as completed or failed.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.subscription_payments.updateMany).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: 'tenant-1', status: 'pending' },
      data: { updated_at: expect.any(Date) },
    });
    expect(
      prisma.subscription_payments.updateMany.mock.calls[0][0].data,
    ).not.toHaveProperty('status');
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error.mock.calls[0][0]).toContain(
      'Failed to resolve subscription payment pay-1',
    );
    expect(logger.error.mock.calls[0][0]).toContain('gateway timeout');
  });

  it('logs the defer failure and still processes the remaining rows', async () => {
    const bad = makePayment({ id: 'bad-1', payment_reference: 'boom' });
    const good = makePayment({ id: 'good-1', payment_reference: 'ok' });
    const txUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([bad, good])
          .mockResolvedValue([]),
        // the defer write for `bad` also fails (db hiccup)
        updateMany: jest.fn().mockRejectedValueOnce(new Error('db down')),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) =>
        work({ subscription_payments: { updateMany: txUpdateMany } }),
      ),
    };
    const providerQuery = {
      queryProviderStatus: jest.fn((_method: string, ref: string | null) =>
        ref === 'boom'
          ? Promise.reject(new Error('provider 503'))
          : Promise.resolve('failed'),
      ),
    };
    const logger = makeLogger();

    await expect(
      reconcileStaleSubscriptionPayments(
        prisma as never,
        providerQuery as never,
        logger as never,
        OLDER_THAN,
      ),
    ).resolves.toBeUndefined();

    expect(logger.error.mock.calls.map(([m]: [string]) => m)).toEqual([
      expect.stringContaining('Failed to resolve subscription payment bad-1'),
      expect.stringContaining('Failed to defer subscription payment bad-1'),
    ]);
    // The unrelated tenant row is still reconciled in the same cron run.
    expect(txUpdateMany).toHaveBeenCalledWith({
      where: { id: 'good-1', tenant_id: 'tenant-1', status: 'pending' },
      data: expect.objectContaining({ status: 'failed' }),
    });
  });

  it('aborts and defers when the subscription invoice vanished mid-transaction', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1' });
    const invoiceUpdate = jest.fn();
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      subscription_payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        aggregate: jest.fn(),
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue(null),
        updateMany: invoiceUpdate,
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };
    const providerQuery = {
      queryProviderStatus: jest.fn().mockResolvedValue('completed'),
    };
    const logger = makeLogger();

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      providerQuery as never,
      logger as never,
      OLDER_THAN,
    );

    expect(logger.error.mock.calls[0][0]).toContain(
      'Subscription invoice invoice-1 no longer exists',
    );
    // No coverage may be applied against an invoice that is not there.
    expect(invoiceUpdate).not.toHaveBeenCalled();
    expect(tx.subscription_payments.aggregate).not.toHaveBeenCalled();
    // The payment stays pending so the next run retries it.
    expect(prisma.subscription_payments.updateMany).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: 'tenant-1', status: 'pending' },
      data: { updated_at: expect.any(Date) },
    });
  });

  it('raises rather than silently dropping late cash it could not flag for refund', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1' });
    const invoiceUpdate = jest.fn();
    const aggregate = jest.fn();
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      subscription_payments: {
        // claim succeeds, refund_required claim finds nothing (raced away)
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
        aggregate,
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          total_amount: '25.00',
          currency: 'USD',
          status: 'paid',
        }),
        updateMany: invoiceUpdate,
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };
    const providerQuery = {
      queryProviderStatus: jest.fn().mockResolvedValue('completed'),
    };
    const logger = makeLogger();

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      providerQuery as never,
      logger as never,
      OLDER_THAN,
    );

    expect(logger.error.mock.calls[0][0]).toContain(
      'changed before late cash could be marked for refund',
    );
    expect(aggregate).not.toHaveBeenCalled();
    expect(invoiceUpdate).not.toHaveBeenCalled();
  });

  it('settles a live invoice from the full completed-payment total', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1' });
    const invoiceUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'invoice-1' }]),
      subscription_payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        // @db.Decimal serialises to a string
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: '25.00' } }),
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          total_amount: '25.00',
          currency: 'USD',
          status: 'pending',
        }),
        updateMany: invoiceUpdate,
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };
    const providerQuery = {
      queryProviderStatus: jest.fn().mockResolvedValue('completed'),
    };
    const logger = makeLogger();

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      providerQuery as never,
      logger as never,
      OLDER_THAN,
    );

    expect(logger.error).not.toHaveBeenCalled();
    // The row lock is taken before the invoice is read, and is tenant-scoped:
    // Prisma is service_role, so an id-only lock would reach across tenants.
    expect(tx.$queryRaw.mock.calls[0][0].values).toEqual([
      'invoice-1',
      'tenant-1',
    ]);
    expect(tx.subscription_invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'invoice-1', tenant_id: 'tenant-1' },
      }),
    );
    expect(invoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'invoice-1', tenant_id: 'tenant-1' },
      data: expect.objectContaining({
        status: 'paid',
        paid_at: expect.any(Date),
      }),
    });
  });

  it('treats a null invoice currency as the platform default when aggregating', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1', currency: null });
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _sum: { amount: '10.00' } });
    const invoiceUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'invoice-1' }]),
      subscription_payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        aggregate,
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          total_amount: '25.00',
          currency: null,
          status: 'partial',
        }),
        updateMany: invoiceUpdate,
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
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
      { error: jest.fn() } as never,
      OLDER_THAN,
    );

    // Platform billing defaults to USD (subscription_invoices.currency), so a
    // legacy NULL-currency invoice must still match its NULL-currency payments.
    expect(aggregate.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      invoice_id: 'invoice-1',
      status: 'completed',
      OR: [{ currency: 'USD' }, { currency: null }],
    });
    // 10 of 25 collected: still partial, and paid_at must not be stamped.
    expect(invoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'invoice-1', tenant_id: 'tenant-1' },
      data: expect.objectContaining({ status: 'partial', paid_at: null }),
    });
  });

  it('treats a NULL invoice status as live rather than terminal', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1' });
    const invoiceUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const paymentUpdate = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'invoice-1' }]),
      subscription_payments: {
        updateMany: paymentUpdate,
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: '25.00' } }),
      },
      subscription_invoices: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'invoice-1',
          total_amount: '25.00',
          currency: 'USD',
          status: null,
        }),
        updateMany: invoiceUpdate,
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      {
        queryProviderStatus: jest.fn().mockResolvedValue('completed'),
      } as never,
      { error: jest.fn() } as never,
      OLDER_THAN,
    );

    // status is nullable; a NULL must not be flagged for refund as if the
    // invoice were already paid/void — the cash belongs to this invoice.
    expect(paymentUpdate).toHaveBeenCalledTimes(1);
    expect(invoiceUpdate).toHaveBeenCalledWith({
      where: { id: 'invoice-1', tenant_id: 'tenant-1' },
      data: expect.objectContaining({ status: 'paid' }),
    });
  });

  it('does not touch the invoice when another worker already claimed the payment', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1' });
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'invoice-1' }]),
      subscription_payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        aggregate: jest.fn(),
      },
      subscription_invoices: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      {
        queryProviderStatus: jest.fn().mockResolvedValue('completed'),
      } as never,
      { error: jest.fn() } as never,
      OLDER_THAN,
    );

    // Double-settlement would apply the same cash twice.
    expect(tx.subscription_invoices.findFirst).not.toHaveBeenCalled();
    expect(tx.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });

  it('never locks or settles an invoice for a failed payment', async () => {
    const payment = makePayment({ invoice_id: 'invoice-1' });
    const tx = {
      $queryRaw: jest.fn(),
      subscription_payments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        aggregate: jest.fn(),
      },
      subscription_invoices: {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    const prisma = {
      subscription_payments: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce([payment])
          .mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn((work: (client: unknown) => unknown) => work(tx)),
    };

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      { queryProviderStatus: jest.fn().mockResolvedValue('failed') } as never,
      { error: jest.fn() } as never,
      OLDER_THAN,
    );

    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.subscription_payments.updateMany).toHaveBeenCalledWith({
      where: { id: 'pay-1', tenant_id: 'tenant-1', status: 'pending' },
      data: expect.objectContaining({
        status: 'failed',
        processed_at: expect.any(Date),
      }),
    });
    expect(tx.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });

  it('scopes the stale sweep to pending rows older than the cutoff', async () => {
    const prisma = {
      subscription_payments: {
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    await reconcileStaleSubscriptionPayments(
      prisma as never,
      { queryProviderStatus: jest.fn() } as never,
      { error: jest.fn() } as never,
      OLDER_THAN,
    );

    expect(prisma.subscription_payments.findMany).toHaveBeenCalledTimes(1);
    const args = prisma.subscription_payments.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      status: 'pending',
      created_at: { lt: OLDER_THAN },
    });
    expect(args.take).toBe(1000);
  });
});
