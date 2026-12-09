import {
  closeInvoicePaymentAttemptAfterPending,
  closeProviderCancelledStripeAttempt,
  markInvoicePaymentAttemptIndeterminate,
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
  resumeIndeterminateStripePaymentAttempt,
  stripeDuplicatePendingPaymentRef,
  waitForWinningPendingPayment,
} from './pending-payment-idempotency.helper';
import {
  committedAidHeadroomTables,
  emptyObligationHeadroomTables,
} from '../common/testing/empty-obligation-headroom.spec-helper';

jest.mock('./finance-exact-relation-guard.helper', () => ({
  lockAndAssertInvoiceRelations: jest.fn().mockResolvedValue(undefined),
  lockAndAssertPaymentRelations: jest.fn().mockResolvedValue(undefined),
  lockFinanceTenantWriter: jest.fn().mockResolvedValue(undefined),
}));

describe('invoice payment-attempt reservation', () => {
  const args = {
    tenantId: 'tenant-1',
    invoiceId: 'invoice-1',
    paymentMethod: 'mpesa',
    amount: '100.00',
    nowMs: 1_700_000_000_000,
  };

  function wireReservationDb(prisma: any) {
    prisma.$queryRaw = jest.fn(async () => {
      const invoice = await prisma.invoices.findFirst();
      return invoice
        ? [
            {
              status: invoice.status ?? 'pending',
              total_amount: invoice.total_amount,
              amount_paid: invoice.amount_paid,
              organization_id: 'school-1',
            },
          ]
        : [];
    });
    prisma.$transaction = jest.fn((work: (tx: any) => unknown) => work(prisma));
    Object.assign(prisma, emptyObligationHeadroomTables());
    return prisma;
  }

  it('uses one atomic invoice key across gateways, so only one provider may start', async () => {
    const prisma = wireReservationDb({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          total_amount: '100.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockRejectedValueOnce({ code: 'P2002' }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn(),
      },
    } as any);

    const mpesa = await reserveInvoicePaymentAttempt(prisma, args);
    const stripe = await reserveInvoicePaymentAttempt(prisma, {
      ...args,
      paymentMethod: 'stripe',
    });

    expect(mpesa).not.toBeNull();
    expect(stripe).toBeNull();
    const [mpesaCreate, stripeCreate] =
      prisma.idempotency_keys.create.mock.calls;
    expect(mpesaCreate[0].data.key).toBe(stripeCreate[0].data.key);
    expect(mpesaCreate[0].data.key).toContain('tenant-1:invoice-1');
  });

  it('allows exactly one conditional takeover of an expired reservation', async () => {
    const prisma = wireReservationDb({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          total_amount: '100.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
        deleteMany: jest.fn(),
      },
    } as any);

    const [first, second] = await Promise.all([
      reserveInvoicePaymentAttempt(prisma, args),
      reserveInvoicePaymentAttempt(prisma, args),
    ]);

    expect([first, second].filter(Boolean)).toHaveLength(1);
    expect(prisma.idempotency_keys.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          key: expect.any(String),
          tenant_id: args.tenantId,
          expires_at: { lte: new Date(args.nowMs) },
        },
      }),
    );
  });

  it('does not take over an expired reservation while any provider payment is pending', async () => {
    const prisma = wireReservationDb({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          total_amount: '100.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        }),
      },
      payments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'payment-live',
          payment_method: 'stripe',
          payment_reference: 'pi-live',
        }),
      },
      idempotency_keys: {
        create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn(),
      },
    } as any);

    await expect(
      reserveInvoicePaymentAttempt(prisma, {
        ...args,
        paymentMethod: 'mpesa',
      }),
    ).resolves.toBeNull();
    expect(prisma.payments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: args.tenantId,
        invoice_id: args.invoiceId,
        OR: [
          { status: 'pending' },
          { payment_method: 'stripe', status: 'failed' },
        ],
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(prisma.idempotency_keys.updateMany).not.toHaveBeenCalled();
  });

  it('treats a failed Stripe intent as live arbitration until provider cancellation', async () => {
    const prisma = wireReservationDb({
      payments: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'payment-failed', payment_reference: 'pi-retryable' },
          ]),
      },
    } as any);
    await expect(
      stripeDuplicatePendingPaymentRef(prisma, {
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        amount: args.amount,
        nowMs: args.nowMs,
      }),
    ).resolves.toEqual({
      reference: 'pi-retryable',
      paymentId: 'payment-failed',
    });
    expect(prisma.payments.findMany.mock.calls[0][0].where.status).toEqual({
      in: ['pending', 'failed'],
    });
  });

  it('fails closed when two live Stripe attempts share one obligation', async () => {
    const prisma = wireReservationDb({
      payments: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'payment-a', payment_reference: 'pi-a' },
          { id: 'payment-b', payment_reference: 'pi-b' },
        ]),
      },
    } as any);

    await expect(
      stripeDuplicatePendingPaymentRef(prisma, {
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        amount: args.amount,
        nowMs: args.nowMs,
      }),
    ).rejects.toThrow('Multiple live Stripe attempts');
  });

  it('atomically closes the row and reservation after provider-confirmed cancellation', async () => {
    const tx = {
      payments: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      idempotency_keys: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as any;
    await closeProviderCancelledStripeAttempt(prisma, {
      tenantId: args.tenantId,
      invoiceId: args.invoiceId,
      paymentId: 'payment-failed',
      paymentIntentId: 'pi-cancelled',
    });
    expect(tx.payments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'payment-failed',
          status: { in: ['pending', 'failed'] },
        }),
        data: expect.objectContaining({ status: 'cancelled' }),
      }),
    );
    expect(tx.idempotency_keys.deleteMany).toHaveBeenCalledWith({
      where: {
        key: 'finance:fee-payment-attempt:tenant-1:invoice-1',
        tenant_id: 'tenant-1',
      },
    });
  });

  it('releases only the reservation token owned by the failed provider call', async () => {
    const prisma = wireReservationDb({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          total_amount: '100.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any);
    const reservation = await reserveInvoicePaymentAttempt(prisma, args);

    await releaseInvoicePaymentAttempt(prisma, reservation!, 'mpesa');

    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledWith({
      where: {
        key: reservation!.key,
        tenant_id: args.tenantId,
        response: {
          equals: {
            __idempotencyIndeterminate: true,
            __feePaymentAttempt: true,
            token: reservation!.token,
            paymentMethod: 'mpesa',
            requestState: 'reserved',
          },
        },
      },
    });
  });

  it('revalidates after winning the arbiter and refuses a charge settled manually while waiting', async () => {
    const prisma = wireReservationDb({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          total_amount: '100.00',
          amount_paid: '100.00',
          organization_id: 'school-1',
        }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any);

    await expect(
      reserveInvoicePaymentAttempt(prisma, args),
    ).resolves.toBeNull();
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('waits for the reservation winner row to become visible without changing ownership', async () => {
    const winningPayment = {
      id: 'payment-winner',
      payment_reference: 'BANK-winner',
      currency: 'KES',
    };
    const prisma = {
      payments: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(winningPayment),
      },
    } as any;

    await expect(
      waitForWinningPendingPayment(
        prisma,
        {
          tenantId: args.tenantId,
          invoiceId: args.invoiceId,
          paymentMethod: 'bank_transfer',
          amount: args.amount,
          nowMs: args.nowMs,
        },
        { attempts: 2, delayMs: 0 },
      ),
    ).resolves.toEqual(winningPayment);

    expect(prisma.payments.findFirst).toHaveBeenCalledTimes(2);
  });

  it('rejects provider reservation for a terminal invoice obligation', async () => {
    const prisma = wireReservationDb({
      invoices: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'paid',
          total_amount: '100.00',
          amount_paid: '100.00',
          organization_id: 'school-1',
        }),
      },
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any);

    await expect(
      reserveInvoicePaymentAttempt(prisma, args),
    ).resolves.toBeNull();
    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('fails closed when a pending provider reservation changes before close', async () => {
    const tx = {
      idempotency_keys: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as any;

    await expect(
      closeInvoicePaymentAttemptAfterPending(
        tx,
        {
          key: 'finance:fee-payment-attempt:tenant-1:invoice-1',
          token: '11111111-1111-4111-8111-111111111111',
          tenantId: 'tenant-1',
          requestState: 'reserved',
        },
        'mpesa',
      ),
    ).rejects.toThrow('Provider attempt ownership changed');
  });

  it('fails closed when an ambiguous provider marker changes before extension', async () => {
    const prisma = {
      idempotency_keys: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    } as any;

    await expect(
      markInvoicePaymentAttemptIndeterminate(
        prisma,
        {
          key: 'finance:fee-payment-attempt:tenant-1:invoice-1',
          token: '11111111-1111-4111-8111-111111111111',
          tenantId: 'tenant-1',
          requestState: 'reserved',
        },
        'stripe',
      ),
    ).rejects.toThrow('Provider attempt ownership changed');
  });

  it('rejects a malformed ambiguous Stripe marker under the invoice lock', async () => {
    const tx = {
      ...emptyObligationHeadroomTables(),
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([
          {
            status: 'pending',
            total_amount: '100.00',
            amount_paid: '0.00',
            organization_id: 'school-1',
          },
        ])
        .mockResolvedValueOnce([
          {
            response: {
              __feePaymentAttempt: true,
              __idempotencyIndeterminate: true,
              paymentMethod: 'stripe',
              requestState: 'indeterminate',
              token: 'not-a-uuid',
            },
          },
        ]),
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: { updateMany: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as any;

    await expect(
      resumeIndeterminateStripePaymentAttempt(prisma, {
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        amount: args.amount,
        nowMs: args.nowMs,
      }),
    ).resolves.toBeNull();
    expect(tx.idempotency_keys.updateMany).not.toHaveBeenCalled();
  });

  it('does not resume an ambiguous Stripe marker while a live payment exists', async () => {
    const tx = {
      ...emptyObligationHeadroomTables(),
      $queryRaw: jest.fn().mockResolvedValue([
        {
          status: 'pending',
          total_amount: '100.00',
          amount_paid: '0.00',
          organization_id: 'school-1',
        },
      ]),
      payments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'payment-live' }),
      },
      idempotency_keys: { updateMany: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as any;

    await expect(
      resumeIndeterminateStripePaymentAttempt(prisma, {
        tenantId: args.tenantId,
        invoiceId: args.invoiceId,
        amount: args.amount,
        nowMs: args.nowMs,
      }),
    ).resolves.toBeNull();
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.idempotency_keys.updateMany).not.toHaveBeenCalled();
  });

  // B65 sweep (INV-MONEY-043): the authoritative gate under the tenant finance
  // lock and the invoice row lock counts committed aid, so a stale pre-lock
  // balance can never put a provider charge above what is still owed.
  describe('aid-aware reservation headroom', () => {
    const lockedDb = () =>
      Object.assign(
        wireReservationDb({
          invoices: {
            findFirst: jest.fn().mockResolvedValue({
              total_amount: '100.00',
              amount_paid: '0.00',
            }),
          },
          payments: { findFirst: jest.fn().mockResolvedValue(null) },
          idempotency_keys: {
            create: jest.fn().mockResolvedValue({}),
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
            deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
        }),
        committedAidHeadroomTables('KES', 8000n),
      );

    it('refuses 100.00 after 80.00 aid and releases the key it created', async () => {
      const prisma = lockedDb();
      await expect(
        reserveInvoicePaymentAttempt(prisma, args),
      ).resolves.toBeNull();
      expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);
    });

    it('reserves the remaining 20.00', async () => {
      await expect(
        reserveInvoicePaymentAttempt(lockedDb(), { ...args, amount: '20.00' }),
      ).resolves.not.toBeNull();
    });

    it('also refuses an ambiguous Stripe resume above the remaining headroom', async () => {
      await expect(
        resumeIndeterminateStripePaymentAttempt(lockedDb(), args),
      ).resolves.toBeNull();
    });
  });
});
