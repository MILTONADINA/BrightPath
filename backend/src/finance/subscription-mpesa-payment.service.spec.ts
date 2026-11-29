import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionMpesaPaymentService } from './subscription-mpesa-payment.service';
import * as reservationModule from './subscription-collection-reservation.helper';
import * as provider from './subscription-mpesa-provider.helper';
import { NoAdmittedMpesaSubscriptionCallback } from './subscription-mpesa-callback-admission.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';
const PAYMENT = '33333333-3333-4333-8333-333333333333';
const LOCAL = `mpesa-reservation:${PAYMENT}`;

describe('SubscriptionMpesaPaymentService', () => {
  const originalEnv = { ...process.env };
  const updateMany = jest.fn();
  const findFirst = jest.fn();
  const raw = jest.fn();
  const tx = {
    subscription_payments: { updateMany, findFirst },
    $queryRaw: raw,
  };
  const prisma = {
    subscription_payments: { updateMany, findFirst },
    $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
  } as unknown as PrismaService;
  // The dispatch path below runs only once a NestJS callback contract is
  // admitted; the default (none) is proven in the describe block at the end.
  const service = new SubscriptionMpesaPaymentService(prisma, {
    admitsCallback: () => true,
  });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    Object.assign(process.env, {
      MPESA_CONSUMER_KEY: 'key',
      MPESA_CONSUMER_SECRET: 'secret',
      MPESA_PASSKEY: 'passkey',
      MPESA_SHORTCODE: '174379',
      MPESA_ENVIRONMENT: 'sandbox',
      MPESA_WEBHOOK_SECRET: 'webhook-secret-0123456789-abcdefghij',
      MPESA_CALLBACK_URL:
        'https://callback.example.test/mpesa/subscription?s=webhook-secret-0123456789-abcdefghij',
    });
    updateMany.mockResolvedValue({ count: 1 });
    jest
      .spyOn(reservationModule, 'reserveSubscriptionCollectionInTransaction')
      .mockResolvedValue({
        outcome: 'reserved',
        payment_id: PAYMENT,
        payment_reference: LOCAL,
        reservation_key: PAYMENT,
        amount: '400.00',
        currency: 'KES',
      });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('dispatches the exact reserved amount and durably hands off the callback id', async () => {
    jest
      .spyOn(provider, 'requestMpesaSubscriptionCollection')
      .mockResolvedValue({
        MerchantRequestID: 'merchant-1',
        CheckoutRequestID: 'checkout-1',
        CustomerMessage: 'Prompt sent',
      });

    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).resolves.toEqual({
      success: true,
      checkout_request_id: 'checkout-1',
      merchant_request_id: 'merchant-1',
      message: 'Prompt sent',
    });
    expect(
      reservationModule.reserveSubscriptionCollectionInTransaction,
    ).toHaveBeenCalledWith(
      tx,
      { tenant_id: TENANT, invoice_id: INVOICE },
      'mpesa',
    );
    expect(provider.requestMpesaSubscriptionCollection).toHaveBeenCalledWith(
      expect.objectContaining({
        identity: {
          paymentId: PAYMENT,
          tenantId: TENANT,
          invoiceId: INVOICE,
          localReference: LOCAL,
        },
        phoneNumber: '254712345678',
        amount: 400,
      }),
    );
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: PAYMENT,
          tenant_id: TENANT,
          invoice_id: INVOICE,
          payment_reference: LOCAL,
          status: 'pending',
        }),
        data: expect.objectContaining({ payment_reference: 'checkout-1' }),
      }),
    );
    expect((prisma.$transaction as jest.Mock).mock.calls[0][1]).toEqual({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('does not contact Daraja for a cross-tenant invoice miss', async () => {
    jest
      .mocked(reservationModule.reserveSubscriptionCollectionInTransaction)
      .mockResolvedValue({ outcome: 'not_found' });
    const request = jest.spyOn(provider, 'requestMpesaSubscriptionCollection');
    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).rejects.toThrow('Invoice not found');
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['currency_not_supported', 'CURRENCY_NOT_SUPPORTED'],
    ['whole_unit_required', 'WHOLE_KES_REQUIRED'],
  ] as const)('fails %s before provider dispatch', async (outcome, code) => {
    jest
      .mocked(reservationModule.reserveSubscriptionCollectionInTransaction)
      .mockResolvedValue({ outcome });
    const request = jest.spyOn(provider, 'requestMpesaSubscriptionCollection');
    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).rejects.toMatchObject<BadRequestException>({
      response: expect.objectContaining({ code }),
    });
    expect(request).not.toHaveBeenCalled();
  });

  it('releases the durable row after a proven no-send/rejection', async () => {
    jest
      .spyOn(provider, 'requestMpesaSubscriptionCollection')
      .mockRejectedValue(new provider.MpesaSubscriptionDefinitiveRejection());
    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ payment_reference: LOCAL }),
        data: expect.objectContaining({ status: 'failed' }),
      }),
    );
  });

  it('retains the durable row after an ambiguous provider dispatch', async () => {
    jest
      .spyOn(provider, 'requestMpesaSubscriptionCollection')
      .mockRejectedValue(new provider.MpesaSubscriptionOutcomeUnknown());
    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it.each(['not_payable', 'in_progress', 'resume', 'recover'] as const)(
    'does not issue another request or release a %s collection',
    async (outcome) => {
      jest
        .mocked(reservationModule.reserveSubscriptionCollectionInTransaction)
        .mockResolvedValue({
          outcome,
          payment_id: PAYMENT,
          payment_reference: LOCAL,
          reservation_key: PAYMENT,
          amount: '400.00',
          currency: 'KES',
        });
      const request = jest.spyOn(
        provider,
        'requestMpesaSubscriptionCollection',
      );
      await expect(
        service.initiate(TENANT, INVOICE, '0712345678'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(request).not.toHaveBeenCalled();
      expect(updateMany).not.toHaveBeenCalled();
    },
  );

  it.each(['0.00', '10000001.00'])(
    'retires an unsent out-of-bounds collection of %s',
    async (amount) => {
      jest
        .mocked(reservationModule.reserveSubscriptionCollectionInTransaction)
        .mockResolvedValue({
          outcome: 'reserved',
          payment_id: PAYMENT,
          payment_reference: LOCAL,
          reservation_key: PAYMENT,
          amount,
          currency: 'KES',
        });
      const request = jest.spyOn(
        provider,
        'requestMpesaSubscriptionCollection',
      );
      await expect(
        service.initiate(TENANT, INVOICE, '0712345678'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(request).not.toHaveBeenCalled();
      expect(updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: PAYMENT,
            tenant_id: TENANT,
            invoice_id: INVOICE,
            payment_reference: LOCAL,
          }),
          data: expect.objectContaining({ status: 'failed' }),
        }),
      );
    },
  );

  it('preserves an unexpected adapter failure and the possibly sent reservation', async () => {
    const failure = new Error('adapter failure');
    jest
      .spyOn(provider, 'requestMpesaSubscriptionCollection')
      .mockRejectedValue(failure);
    await expect(service.initiate(TENANT, INVOICE, '0712345678')).rejects.toBe(
      failure,
    );
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('fails before reservation when the secret-bearing callback is not proven', async () => {
    process.env.MPESA_WEBHOOK_SECRET = 'wrong-secret';
    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(
      reservationModule.reserveSubscriptionCollectionInTransaction,
    ).not.toHaveBeenCalled();
  });
});

describe('SubscriptionMpesaPaymentService with no admitted NestJS callback contract (O-55-6)', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;
  const transaction = jest.fn();
  const updateMany = jest.fn();
  const prisma = {
    subscription_payments: { updateMany, create: jest.fn() },
    $transaction: transaction,
  } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  async function expectRefusedBeforeAnyEffect(
    service: SubscriptionMpesaPaymentService,
  ) {
    // The provider client is faked at its HTTP edge: Daraja is fetch().
    const daraja = jest.fn();
    global.fetch = daraja;
    const reserve = jest.spyOn(
      reservationModule,
      'reserveSubscriptionCollectionInTransaction',
    );
    await expect(
      service.initiate(TENANT, INVOICE, '0712345678'),
    ).rejects.toMatchObject({
      status: 503,
      response: expect.objectContaining({ code: 'PROVIDER_NOT_CONFIGURED' }),
    });
    expect(daraja).not.toHaveBeenCalled();
    expect(transaction).not.toHaveBeenCalled();
    expect(reserve).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  }

  it('refuses initiation with PROVIDER_NOT_CONFIGURED even when every credential and a valid callback URL are set', async () => {
    Object.assign(process.env, {
      MPESA_CONSUMER_KEY: 'key',
      MPESA_CONSUMER_SECRET: 'secret',
      MPESA_PASSKEY: 'passkey',
      MPESA_SHORTCODE: '174379',
      MPESA_ENVIRONMENT: 'sandbox',
      MPESA_WEBHOOK_SECRET: 'webhook-secret-0123456789-abcdefghij',
      MPESA_CALLBACK_URL:
        'https://callback.example.test/mpesa/subscription?s=webhook-secret-0123456789-abcdefghij',
    });
    await expectRefusedBeforeAnyEffect(
      new SubscriptionMpesaPaymentService(prisma),
    );
  });

  it('refuses the same way with the legacy Edge webhook URL configured', async () => {
    Object.assign(process.env, {
      MPESA_CONSUMER_KEY: 'key',
      MPESA_CONSUMER_SECRET: 'secret',
      MPESA_PASSKEY: 'passkey',
      MPESA_SHORTCODE: '174379',
      MPESA_ENVIRONMENT: 'sandbox',
      MPESA_WEBHOOK_SECRET: 'webhook-secret-0123456789-abcdefghij',
      MPESA_CALLBACK_URL:
        'https://project.supabase.co/functions/v1/mpesa-webhook?s=webhook-secret-0123456789-abcdefghij',
    });
    await expectRefusedBeforeAnyEffect(
      new SubscriptionMpesaPaymentService(prisma),
    );
  });

  it('refuses the same way with MPESA_CALLBACK_URL unset', async () => {
    delete process.env.MPESA_CALLBACK_URL;
    await expectRefusedBeforeAnyEffect(
      new SubscriptionMpesaPaymentService(prisma),
    );
  });

  it('the default admission port admits no callback', () => {
    expect(new NoAdmittedMpesaSubscriptionCallback().admitsCallback()).toBe(
      false,
    );
  });
});
