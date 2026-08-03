import {
  releaseInvoicePaymentAttempt,
  reserveInvoicePaymentAttempt,
} from './pending-payment-idempotency.helper';

describe('invoice payment-attempt reservation', () => {
  const args = {
    tenantId: 'tenant-1',
    invoiceId: 'invoice-1',
    paymentMethod: 'mpesa',
    nowMs: 1_700_000_000_000,
  };

  it('uses one atomic invoice key across gateways, so only one provider may start', async () => {
    const prisma = {
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest
          .fn()
          .mockResolvedValueOnce({})
          .mockRejectedValueOnce({ code: 'P2002' }),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        deleteMany: jest.fn(),
      },
    } as any;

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
    const prisma = {
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        updateMany: jest
          .fn()
          .mockResolvedValueOnce({ count: 1 })
          .mockResolvedValueOnce({ count: 0 }),
        deleteMany: jest.fn(),
      },
    } as any;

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
    const prisma = {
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
    } as any;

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
        status: 'pending',
        deleted_at: null,
      },
      select: { id: true },
    });
    expect(prisma.idempotency_keys.updateMany).not.toHaveBeenCalled();
  });

  it('releases only the reservation token owned by the failed provider call', async () => {
    const prisma = {
      payments: { findFirst: jest.fn().mockResolvedValue(null) },
      idempotency_keys: {
        create: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn(),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any;
    const reservation = await reserveInvoicePaymentAttempt(prisma, args);

    await releaseInvoicePaymentAttempt(prisma, reservation!, 'mpesa');

    expect(prisma.idempotency_keys.deleteMany).toHaveBeenCalledWith({
      where: {
        key: reservation!.key,
        tenant_id: args.tenantId,
        response: {
          equals: {
            __feePaymentAttempt: true,
            token: reservation!.token,
            paymentMethod: 'mpesa',
          },
        },
      },
    });
  });
});
