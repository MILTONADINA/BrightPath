import {
  BadGatewayException,
  ConflictException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionStripePaymentService } from './subscription-stripe-payment.service';
import * as provider from './subscription-stripe-provider.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';

function reservation(outcome: 'reserved' | 'resume' = 'reserved') {
  return {
    outcome,
    payment_id: PAYMENT,
    payment_reference: `stripe-reservation:${PAYMENT}`,
    reservation_key: PAYMENT,
    amount: '125.50',
    currency: 'KES',
  } as const;
}

describe('SubscriptionStripePaymentService', () => {
  const originalSecret = process.env.STRIPE_SECRET_KEY;
  const originalPublishable = process.env.STRIPE_PUBLISHABLE_KEY;
  const updateMany = jest.fn();
  const findFirst = jest.fn();
  const prisma = {
    subscription_payments: { updateMany, findFirst },
  } as unknown as PrismaService;
  const settlement = {
    reserveSubscription: jest.fn(),
    reconcileSubscription: jest.fn(),
  };
  const service = new SubscriptionStripePaymentService(
    prisma,
    settlement as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    process.env.STRIPE_SECRET_KEY = 'sk_test_platform';
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_platform';
    updateMany.mockResolvedValue({ count: 1 });
  });

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = originalSecret;
    if (originalPublishable === undefined)
      delete process.env.STRIPE_PUBLISHABLE_KEY;
    else process.env.STRIPE_PUBLISHABLE_KEY = originalPublishable;
  });

  it.each([
    ['missing browser key', 'sk_test_platform', undefined],
    ['mixed key modes', 'sk_live_platform', 'pk_test_platform'],
  ])(
    'fails closed before reserving for %s',
    async (_case, secret, publishable) => {
      process.env.STRIPE_SECRET_KEY = secret;
      if (publishable === undefined) delete process.env.STRIPE_PUBLISHABLE_KEY;
      else process.env.STRIPE_PUBLISHABLE_KEY = publishable;

      await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(settlement.reserveSubscription).not.toHaveBeenCalled();
    },
  );

  it('creates and durably hands off the exact server-reserved intent', async () => {
    settlement.reserveSubscription.mockResolvedValue(reservation());
    jest.spyOn(provider, 'createStripeSubscriptionIntent').mockResolvedValue({
      id: 'pi_exact',
      status: 'requires_payment_method',
      clientSecret: 'pi_exact_secret',
    });

    await expect(service.initiate(TENANT, INVOICE)).resolves.toEqual({
      success: true,
      payment_intent_id: 'pi_exact',
      client_secret: 'pi_exact_secret',
      publishable_key: 'pk_test_platform',
    });
    expect(settlement.reserveSubscription).toHaveBeenCalledWith({
      tenant_id: TENANT,
      invoice_id: INVOICE,
    });
    expect(provider.createStripeSubscriptionIntent).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: TENANT,
        invoiceId: INVOICE,
        paymentId: PAYMENT,
        amountMinor: 12550,
        currency: 'KES',
      }),
      PAYMENT,
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: PAYMENT,
          tenant_id: TENANT,
          invoice_id: INVOICE,
          payment_reference: `stripe-reservation:${PAYMENT}`,
          status: 'pending',
        }),
        data: expect.objectContaining({ payment_reference: 'pi_exact' }),
      }),
    );
  });

  it('INV-CONC-002 never contacts the provider while the durable reservation is pending or failed', async () => {
    let rejectReservation!: (error: Error) => void;
    settlement.reserveSubscription.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectReservation = reject;
      }),
    );
    const create = jest
      .spyOn(provider, 'createStripeSubscriptionIntent')
      .mockResolvedValue({
        id: 'pi_must_not_be_created',
        status: 'requires_payment_method',
        clientSecret: 'pi_must_not_be_created_secret',
      });
    const result = service.initiate(TENANT, INVOICE);
    await Promise.resolve();
    expect(settlement.reserveSubscription).toHaveBeenCalledTimes(1);
    expect(create).not.toHaveBeenCalled();
    const failure = new Error('reservation durability failed');
    const rejected = expect(result).rejects.toBe(failure);
    rejectReservation(failure);
    await rejected;
    expect(create).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('turns a cross-tenant invoice miss into 404 without provider contact', async () => {
    settlement.reserveSubscription.mockResolvedValue({ outcome: 'not_found' });
    const create = jest.spyOn(provider, 'createStripeSubscriptionIntent');
    await expect(service.initiate(TENANT, INVOICE)).rejects.toThrow(
      'Invoice not found',
    );
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    'not_payable',
    'in_progress',
    'currency_not_supported',
    'whole_unit_required',
  ])(
    'does not dispatch or retire a reservation rejected as %s',
    async (outcome) => {
      settlement.reserveSubscription.mockResolvedValue({ outcome });
      const create = jest.spyOn(provider, 'createStripeSubscriptionIntent');
      await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(create).not.toHaveBeenCalled();
      expect(updateMany).not.toHaveBeenCalled();
    },
  );

  it.each(['reserved', 'resume', 'recover'])(
    'rejects an unrepresentable amount and retires only a new unsent reservation (%s)',
    async (outcome) => {
      settlement.reserveSubscription.mockResolvedValue({
        ...reservation(),
        outcome,
        amount: '0.001',
      });
      const create = jest.spyOn(provider, 'createStripeSubscriptionIntent');
      const recover = jest.spyOn(provider, 'recoverStripeSubscriptionIntent');
      await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(create).not.toHaveBeenCalled();
      expect(recover).not.toHaveBeenCalled();
      if (outcome === 'reserved') {
        expect(updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              id: PAYMENT,
              tenant_id: TENANT,
              invoice_id: INVOICE,
              payment_reference: `stripe-reservation:${PAYMENT}`,
              status: 'pending',
            }),
            data: expect.objectContaining({ status: 'failed' }),
          }),
        );
      } else expect(updateMany).not.toHaveBeenCalled();
    },
  );

  it('preserves an ordinary provider error without releasing an uncertain reservation', async () => {
    settlement.reserveSubscription.mockResolvedValue(reservation());
    const failure = new Error('unexpected provider adapter failure');
    jest
      .spyOn(provider, 'createStripeSubscriptionIntent')
      .mockRejectedValue(failure);
    await expect(service.initiate(TENANT, INVOICE)).rejects.toBe(failure);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it.each(['unreadable', 'missing-client-secret', 'unapplied-cancellation'])(
    'does not offer a new charge when recovered state is %s',
    async (state) => {
      settlement.reserveSubscription.mockResolvedValue({
        ...reservation(),
        outcome: 'recover',
        payment_reference: 'pi_existing',
      });
      const recover = jest.spyOn(provider, 'recoverStripeSubscriptionIntent');
      if (state === 'unreadable')
        recover.mockRejectedValue(
          new provider.UnknownStripeSubscriptionOutcome(),
        );
      else
        recover.mockResolvedValue({
          id: 'pi_existing',
          status:
            state === 'unapplied-cancellation' ? 'canceled' : 'requires_action',
          clientSecret: null,
        });
      settlement.reconcileSubscription.mockResolvedValue({ applied: false });
      const create = jest.spyOn(provider, 'createStripeSubscriptionIntent');
      await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(create).not.toHaveBeenCalled();
      expect(updateMany).not.toHaveBeenCalled();
      if (state === 'unapplied-cancellation')
        expect(settlement.reconcileSubscription).toHaveBeenCalledWith(
          expect.objectContaining({
            tenant_id: TENANT,
            payment_reference: 'pi_existing',
            status: 'cancelled',
          }),
        );
      else expect(settlement.reconcileSubscription).not.toHaveBeenCalled();
    },
  );

  it('recovers the same provider intent instead of creating another', async () => {
    settlement.reserveSubscription.mockResolvedValue({
      outcome: 'recover',
      payment_id: PAYMENT,
      payment_reference: 'pi_existing',
      amount: '125.50',
      currency: 'KES',
    });
    jest.spyOn(provider, 'recoverStripeSubscriptionIntent').mockResolvedValue({
      id: 'pi_existing',
      status: 'requires_action',
      clientSecret: 'pi_existing_secret',
    });
    const create = jest.spyOn(provider, 'createStripeSubscriptionIntent');

    await expect(service.initiate(TENANT, INVOICE)).resolves.toMatchObject({
      payment_intent_id: 'pi_existing',
      client_secret: 'pi_existing_secret',
      publishable_key: 'pk_test_platform',
    });
    expect(create).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('releases only a definitely rejected first generation', async () => {
    settlement.reserveSubscription.mockResolvedValue(reservation());
    jest
      .spyOn(provider, 'createStripeSubscriptionIntent')
      .mockRejectedValue(new provider.DefinitiveStripeSubscriptionRejection());
    await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'failed' }),
      }),
    );
  });

  it('retains the reservation when provider outcome is ambiguous', async () => {
    settlement.reserveSubscription.mockResolvedValue(reservation());
    jest
      .spyOn(provider, 'createStripeSubscriptionIntent')
      .mockRejectedValue(new provider.UnknownStripeSubscriptionOutcome());
    await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it.each(['opaque failure', { opaque: 'failure' }])(
    'normalizes a non-Error rejection without retiring its uncertain reservation',
    async (failure) => {
      settlement.reserveSubscription.mockResolvedValue(reservation());
      jest
        .spyOn(provider, 'createStripeSubscriptionIntent')
        .mockRejectedValue(failure);
      await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(updateMany).not.toHaveBeenCalled();
    },
  );

  it('durably cancels a recovered provider cancellation before allowing retry', async () => {
    settlement.reserveSubscription.mockResolvedValue({
      outcome: 'recover',
      payment_id: PAYMENT,
      payment_reference: 'pi_canceled',
      amount: '125.50',
      currency: 'KES',
    });
    settlement.reconcileSubscription.mockResolvedValue({ applied: true });
    jest.spyOn(provider, 'recoverStripeSubscriptionIntent').mockResolvedValue({
      id: 'pi_canceled',
      status: 'canceled',
      clientSecret: null,
    });
    await expect(service.initiate(TENANT, INVOICE)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(settlement.reconcileSubscription).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_id: TENANT,
        payment_reference: 'pi_canceled',
        status: 'cancelled',
        provider_amount: '125.50',
        provider_currency: 'KES',
        provider_source: 'platform',
      }),
    );
  });
});
