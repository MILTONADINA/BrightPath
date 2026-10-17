import { findStripeRefundPayment } from './payments-gateway-refund-lookup.helper';

describe('findStripeRefundPayment', () => {
  const prismaWith = (findFirst: jest.Mock) => ({
    payments: { findFirst },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        poisoned_invoice_relation: false,
        poisoned_payment_relation: false,
      },
    ]),
  });

  it('binds the row id and PaymentIntent to one refundable payment', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = prismaWith(findFirst);

    await findStripeRefundPayment(prisma as never, 'tenant-1', {
      transactionId: 'payment-1',
      payment_intent_id: 'pi_1',
      amount: 25.5,
    });

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'payment-1',
          tenant_id: 'tenant-1',
          deleted_at: null,
          status: { in: ['completed', 'paid'] },
          payment_method: 'stripe',
          refunds: {
            none: { status: { not: 'rejected' }, deleted_at: null },
          },
          payment_reference: 'pi_1',
          amount: { gte: 25.5 },
        }),
      }),
    );
    expect(findFirst.mock.calls[0][0].where.OR).toBeUndefined();
  });

  it('omits optional reference and amount predicates for a full refund', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = prismaWith(findFirst);

    await findStripeRefundPayment(prisma as never, 'tenant-1', {
      transactionId: 'payment-1',
    });

    const where = findFirst.mock.calls[0][0].where;
    expect(where.id).toBe('payment-1');
    expect(where.payment_reference).toBeUndefined();
    expect(where.amount).toBeUndefined();
  });

  it('resolves the opaque refund target inside the authorizing school', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = prismaWith(findFirst);

    await findStripeRefundPayment(
      prisma as never,
      'tenant-1',
      { transactionId: 'payment-1' },
      { tenantWide: false, organizationIds: ['school-a'] },
    );

    expect(findFirst.mock.calls[0][0].where.AND).toEqual(
      expect.arrayContaining([
        {
          students: {
            is: { organization_id: { in: ['school-a'] } },
          },
        },
      ]),
    );
  });

  it('rejects a corrupt cross-tenant invoice relation instead of trusting its currency', async () => {
    const findFirst = jest.fn().mockResolvedValue({
      id: 'payment-1',
      invoice_id: 'invoice-b',
      currency: 'KES',
      invoices: { currency: 'UGX', tenant_id: 'tenant-b' },
    });
    const prisma = prismaWith(findFirst);

    await expect(
      findStripeRefundPayment(prisma as never, 'tenant-a', {
        transactionId: 'payment-1',
      }),
    ).resolves.toBeNull();
  });
});
