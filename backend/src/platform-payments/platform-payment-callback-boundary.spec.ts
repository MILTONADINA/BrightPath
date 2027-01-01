import { PlatformPaymentService } from './platform-payment.service';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import type {
  PlatformPaymentBinding,
  PlatformPaymentLedger,
  PlatformPaymentRecord,
} from './platform-payment-contract';
import {
  expected,
  runtime,
  signed,
  stripeCustody,
  stripeEvent,
  stripeInitiation,
  StripeSimulator,
} from './platform-payment.spec-helper';

/** The store must not be able to turn a callback into a different payment. */
describe('callback coordinator defence against a faulty ledger binding', () => {
  it.each<PlatformPaymentBinding | null>([
    null,
    { providerRef: 'pi_other', merchantRequestId: '' },
    { providerRef: 'pi_test1', merchantRequestId: 'other' },
  ])(
    'refuses an absent or changed durable binding before reconciliation',
    async (binding) => {
      const row: PlatformPaymentRecord = {
        expected,
        binding,
        provider: 'stripe',
        merchant: stripeCustody.merchant,
        status: 'pending',
      };
      const ledger: PlatformPaymentLedger = {
        reserve: jest.fn(),
        get: jest.fn(),
        claim: jest.fn(),
        bind: jest.fn(),
        append: jest.fn(),
        locate: jest.fn().mockResolvedValue(row),
        locateLost: jest.fn().mockResolvedValue(null),
      };
      const provider = new StripePlatformPaymentAdapter(
        runtime,
        stripeCustody,
        stripeInitiation,
        new StripeSimulator(),
      );
      const reconcile = jest.spyOn(provider, 'reconcile');
      const service = new PlatformPaymentService(
        runtime,
        [provider],
        { load: jest.fn(), assertOutstanding: jest.fn() },
        ledger,
      );
      const raw = stripeEvent();
      await expect(
        service.callback('stripe', raw, signed(raw)),
      ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
      expect(reconcile).not.toHaveBeenCalled();
      expect(ledger.append).not.toHaveBeenCalled();
    },
  );
});
