import { Test } from '@nestjs/testing';
import axios from 'axios';
import {
  localAxiosTrickle,
  expectTrickleDeadline,
} from '../common/http-trickle.spec-helper';
import { ProviderEgressTimeoutError } from '../common/provider-egress-deadline.helper';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import {
  raiseMpesaStkPush,
  MpesaRequestNotSentError,
  MpesaProviderOutcomeUnknownError,
} from './mpesa-stk-push.helper';
import { requestStripePaymentIntent } from './stripe-payment-intent-request.helper';
import { fetchStripePendingIntent } from './stripe-pending-intent.helper';
import { issueStripeRefund } from './stripe-refund-provider.helper';
import {
  createStripeSubscriptionIntent,
  recoverStripeSubscriptionIntent,
  UnknownStripeSubscriptionOutcome,
} from './subscription-stripe-provider.helper';

const cfg = {
  consumer_key: 'test-consumer',
  consumer_secret: 'test-consumer-secret',
  business_shortcode: '174379',
  passkey: 'test-passkey',
  callback_url: 'https://callback.example',
  secret_key: 'sk_test_deadline',
  publishable_key: 'pk_test_deadline',
  webhook_secret: 'whsec_deadline',
};
const terms = {
  secretKey: 'sk_test_deadline',
  tenantId: 'tenant',
  invoiceId: 'invoice',
  paymentId: 'payment',
  amountMinor: 100,
  currency: 'KES',
  livemode: false,
};
const stk = () =>
  raiseMpesaStkPush(
    cfg,
    { invoiceId: 'invoice', phoneNumber: '254700000001', amount: 1 },
    0,
  );

describe('finance HTTP absolute deadlines with the installed Axios adapter', () => {
  let wire: Awaited<ReturnType<typeof localAxiosTrickle>>;
  beforeEach(async () => {
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
    wire = await localAxiosTrickle();
  });
  afterEach(async () => {
    await wire.cleanup();
    jest.restoreAllMocks();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it.each(['mpesa', 'stripe'])(
    '%s gateway connection test aborts a trickling body at 10000ms',
    async (gateway) => {
      const module = await Test.createTestingModule({
        providers: [
          FinanceGatewaySettingsService,
          { provide: PrismaService, useValue: {} },
          { provide: EncryptionService, useValue: {} },
        ],
      }).compile();
      const service = module.get(FinanceGatewaySettingsService);
      jest.spyOn(service, 'getForCharge').mockResolvedValue(cfg);
      const outcome = await expectTrickleDeadline(
        wire,
        10000,
        service.test('user', gateway),
      );
      expect(outcome.value).toMatchObject({ success: false });
      expect(wire.requests[0].timeout).toBe(10000);
      await module.close();
    },
  );

  it('M-Pesa OAuth expiry is pre-dispatch and never sends an STK request', async () => {
    const outcome = await expectTrickleDeadline(wire, 10000, stk());
    expect(outcome.error).toBeInstanceOf(MpesaRequestNotSentError);
    expect(wire.requests).toHaveLength(1);
    expect(wire.requests[0].method).toBe('get');
  });

  it('M-Pesa STK expiry is an indeterminate dispatched outcome', async () => {
    jest
      .spyOn(axios, 'get')
      .mockResolvedValueOnce({ data: { access_token: 'test-token' } });
    const outcome = await expectTrickleDeadline(wire, 15000, stk());
    expect(outcome.error).toBeInstanceOf(MpesaProviderOutcomeUnknownError);
    expect(wire.requests[0].timeout).toBe(15000);
  });

  it('Stripe intent abort retains the reservation idempotency key', async () => {
    const outcome = await expectTrickleDeadline(
      wire,
      15000,
      requestStripePaymentIntent({
        secretKey: terms.secretKey,
        reservationToken: 'stable-reservation',
        invoiceId: terms.invoiceId,
        currency: 'kes',
        minorUnit: 100,
      }),
    );
    expect(outcome.error).toBeInstanceOf(ProviderEgressTimeoutError);
    expect(wire.requests[0].headers?.['Idempotency-Key']).toBe(
      'stable-reservation',
    );
    expect(wire.requests).toHaveLength(1);
  });

  it('Stripe pending-intent expiry refuses a duplicate and does not release the old intent', async () => {
    const cancelled = jest.fn();
    const outcome = await expectTrickleDeadline(
      wire,
      15000,
      fetchStripePendingIntent(
        terms.secretKey,
        'pi_existing',
        {
          invoiceId: 'invoice',
          amountMinor: 100,
          currency: 'KES',
          livemode: false,
        },
        { warn: jest.fn() },
        cancelled,
      ),
    );
    expect(outcome.value).toEqual({ clientSecret: '', paymentIntentId: '' });
    expect(cancelled).not.toHaveBeenCalled();
    expect(wire.requests).toHaveLength(1);
    expect(wire.requests[0].method).toBe('get');
  });

  it('Stripe refund expiry retains refund idempotency and never retries', async () => {
    const outcome = await expectTrickleDeadline(
      wire,
      15000,
      issueStripeRefund({
        secretKey: terms.secretKey,
        body: 'payment_intent=pi_existing',
        idempotencyKey: 'stable-refund',
      }),
    );
    expect(outcome.error).toBeInstanceOf(ProviderEgressTimeoutError);
    expect(wire.requests[0].headers?.['Idempotency-Key']).toBe('stable-refund');
    expect(wire.requests).toHaveLength(1);
  });

  it('subscription Stripe creation expiry remains unknown with its stable key', async () => {
    const outcome = await expectTrickleDeadline(
      wire,
      15000,
      createStripeSubscriptionIntent(terms, 'stable-subscription'),
    );
    expect(outcome.error).toBeInstanceOf(UnknownStripeSubscriptionOutcome);
    expect(wire.requests[0].headers?.['Idempotency-Key']).toBe(
      'stable-subscription',
    );
    expect(wire.requests).toHaveLength(1);
  });

  it('subscription Stripe recovery expiry remains unknown and performs no POST', async () => {
    const outcome = await expectTrickleDeadline(
      wire,
      15000,
      recoverStripeSubscriptionIntent(terms, 'pi_existing'),
    );
    expect(outcome.error).toBeInstanceOf(UnknownStripeSubscriptionOutcome);
    expect(wire.requests).toHaveLength(1);
    expect(wire.requests[0].method).toBe('get');
  });
});
