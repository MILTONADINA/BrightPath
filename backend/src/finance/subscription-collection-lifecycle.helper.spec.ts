import { PrismaService } from '../prisma/prisma.service';
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import {
  handoffMpesaSubscriptionCollection,
  handoffStripeSubscriptionCollection,
  retireSubscriptionCollection,
} from './subscription-collection-lifecycle.helper';

const IDENTITY = {
  paymentId: '33333333-3333-4333-8333-333333333333',
  tenantId: '22222222-2222-4222-8222-222222222222',
  invoiceId: '11111111-1111-4111-8111-111111111111',
  localReference: 'mpesa-reservation:33333333-3333-4333-8333-333333333333',
};

describe('subscription collection lifecycle', () => {
  it('retires only the exact still-pending reservation', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      subscription_payments: { updateMany },
    } as unknown as PrismaService;
    await retireSubscriptionCollection(prisma, IDENTITY);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: IDENTITY.paymentId,
          tenant_id: IDENTITY.tenantId,
          invoice_id: IDENTITY.invoiceId,
          payment_reference: IDENTITY.localReference,
          status: 'pending',
        },
        data: expect.objectContaining({ status: 'failed' }),
      }),
    );
  });

  it('recovers a Stripe handoff whose update acknowledgement was lost', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue({ id: IDENTITY.paymentId });
    const prisma = {
      subscription_payments: { updateMany, findFirst },
    } as unknown as PrismaService;
    await expect(
      handoffStripeSubscriptionCollection(prisma, IDENTITY, 'pi_exact'),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: IDENTITY.tenantId,
          invoice_id: IDENTITY.invoiceId,
          payment_reference: 'pi_exact',
        }),
      }),
    );
  });

  it('does not report retirement when the owned pending row was not changed', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const prisma = {
      subscription_payments: { updateMany },
    } as unknown as PrismaService;
    await expect(
      retireSubscriptionCollection(prisma, IDENTITY),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('reports an uncertain Stripe handoff when neither the write nor exact reread proves it', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = {
      subscription_payments: { updateMany, findFirst },
    } as unknown as PrismaService;
    await expect(
      handoffStripeSubscriptionCollection(prisma, IDENTITY, 'pi_exact'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        id: IDENTITY.paymentId,
        tenant_id: IDENTITY.tenantId,
        invoice_id: IDENTITY.invoiceId,
        payment_reference: 'pi_exact',
        payment_method: 'card',
        status: 'pending',
      },
      select: { id: true },
    });
  });

  it('recovers an already mapped M-Pesa request before attempting an alias', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue({ id: IDENTITY.paymentId });
    const raw = jest.fn();
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).resolves.toBe('mapped');
    expect(raw).not.toHaveBeenCalled();
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: IDENTITY.tenantId,
      payment_reference: 'checkout-1',
      payment_method: 'mpesa',
    });
  });

  it.each([null, [], 'not-an-alias', { checkout_request_id: 'other-request' }])(
    'rejects a malformed or mismatched persisted callback alias (%#)',
    async (payload) => {
      const updateMany = jest.fn().mockResolvedValue({ count: 0 });
      const findFirst = jest.fn().mockResolvedValue(null);
      const raw = jest.fn().mockResolvedValue([{ payload }]);
      const tx = {
        subscription_payments: { updateMany, findFirst },
        $queryRaw: raw,
      };
      const prisma = {
        $transaction: jest.fn((work: (client: typeof tx) => unknown) =>
          work(tx),
        ),
      } as unknown as PrismaService;
      await expect(
        handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(updateMany).toHaveBeenCalledTimes(1);
    },
  );

  it('recovers the exact pre-existing alias and retries the same handoff', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const payload = {
      reservation_id: IDENTITY.paymentId,
      tenant_id: IDENTITY.tenantId,
      invoice_id: IDENTITY.invoiceId,
      local_reference: IDENTITY.localReference,
      checkout_request_id: 'checkout-1',
    };
    const raw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ payload }]);
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;
    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).resolves.toBe('mapped');
    expect(raw).toHaveBeenCalledTimes(2);
    expect(updateMany).toHaveBeenCalledTimes(2);
    // The retry is the same guarded update: the same exact alias in `where` and the
    // same reference in `data`. Each attempt stamps its own updated_at, and two reads
    // of the clock can land in different milliseconds, so the stamp is checked for
    // shape and not for equality with the first attempt's.
    const [first, retry] = updateMany.mock.calls.map(([argument]) => argument);
    expect(first.data.updated_at).toBeInstanceOf(Date);
    expect(retry).toEqual({
      ...first,
      data: { ...first.data, updated_at: expect.any(Date) },
    });
  });

  it('durably aliases an indeterminate M-Pesa handoff for callback repair', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const alias = {
      reservation_id: IDENTITY.paymentId,
      tenant_id: IDENTITY.tenantId,
      invoice_id: IDENTITY.invoiceId,
      local_reference: IDENTITY.localReference,
      checkout_request_id: 'checkout-1',
    };
    const raw = jest.fn().mockResolvedValue([{ payload: alias }]);
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;

    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).resolves.toBe('aliased');
    expect(raw).toHaveBeenCalledTimes(1);
  });

  it('fails closed when a conflicting alias lookup is not exactly singular', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 0 });
    const findFirst = jest.fn().mockResolvedValue(null);
    const raw = jest
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { payload: { checkout_request_id: 'checkout-1' } },
        { payload: { checkout_request_id: 'checkout-1' } },
      ]);
    const tx = {
      subscription_payments: { updateMany, findFirst },
      $queryRaw: raw,
    };
    const prisma = {
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    } as unknown as PrismaService;

    await expect(
      handoffMpesaSubscriptionCollection(prisma, IDENTITY, 'checkout-1'),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PAYMENT_HANDOFF_UNCERTAIN' }),
    });
    expect(updateMany).toHaveBeenCalledTimes(1);
  });
});
