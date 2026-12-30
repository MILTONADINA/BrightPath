import { randomUUID } from 'node:crypto';
import { requestMpesaSubscriptionCollection } from '../finance/subscription-mpesa-provider.helper';
import type {
  MpesaPlatformInitiation,
  PlatformPaymentExpected,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
} from './platform-payment-contract';
import type { MpesaPlatformCustody } from './mpesa-platform-payment.adapter';
import type { PlatformPaymentJournalPort } from './platform-payment-ledger';
import { PlatformSandboxDispatch } from './platform-payment-dispatch';
import { assertMpesaSandboxCustody } from './platform-payment-custody';
import {
  equal,
  fingerprint,
  refuse,
  validateExpected,
} from './platform-payment-helper';
import { beforeSend } from './platform-payment-failure';

/** Reuse the existing Daraja subscription request/response and correlation helper. */
export class MpesaSandboxSubscriptionInitiation implements MpesaPlatformInitiation {
  private readonly custody: MpesaPlatformCustody;
  private readonly dispatch: PlatformSandboxDispatch;

  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    custody: MpesaPlatformCustody,
    quotes: PlatformPaymentQuotePort,
    journal: PlatformPaymentJournalPort,
  ) {
    this.custody = Object.freeze({ ...custody });
    this.dispatch = new PlatformSandboxDispatch(runtime, quotes, journal);
  }

  assertSandbox(custody: MpesaPlatformCustody) {
    const fields: readonly (keyof MpesaPlatformCustody)[] = [
      'consumerKey',
      'consumerSecret',
      'passkey',
      'shortcode',
      'callbackUrl',
      'callbackSecret',
      'environment',
    ];
    return (
      this.runtime.mode === 'practice' &&
      this.custody.environment === 'sandbox' &&
      fields.every(
        (field) =>
          !!this.custody[field] && equal(this.custody[field], custody[field]),
      )
    );
  }

  async initiate(
    tenantId: string,
    invoiceId: string,
    phone: string,
    expected?: PlatformPaymentExpected,
  ) {
    await beforeSend(() => {
      if (!this.assertSandbox(this.custody)) refuse('PROVIDER_NOT_CONFIGURED');
      assertMpesaSandboxCustody(this.runtime, this.custody);
    });
    const correlation = randomUUID();
    const stored = await this.dispatch.take(
      tenantId,
      invoiceId,
      expected,
      fingerprint(correlation),
    );
    const amount = await beforeSend(() => {
      validateExpected(stored);
      const units = BigInt(stored.amountMinor);
      if (
        stored.country !== 'KE' ||
        stored.currency !== 'KES' ||
        units % 100n !== 0n ||
        units > 1000000000n
      )
        refuse('PROVIDER_AMOUNT_INVALID');
      if (!/^254[17][0-9]{8}$/.test(phone))
        refuse('PLATFORM_PAYMENT_PHONE_INVALID');
      return units;
    });
    const identity = {
      paymentId: stored.paymentId,
      tenantId,
      invoiceId,
      localReference: `mpesa-reservation:${stored.paymentId}`,
    };
    const callback = new URL(this.custody.callbackUrl);
    callback.searchParams.set('correlation', correlation);
    const response = await requestMpesaSubscriptionCollection({
      config: { ...this.custody, callbackUrl: callback.toString() },
      identity,
      phoneNumber: phone,
      amount: (amount / 100n).toString(),
      now: this.runtime.now(),
    });
    return {
      success: true as const,
      checkout_request_id: response.CheckoutRequestID,
      merchant_request_id: response.MerchantRequestID,
      message: response.CustomerMessage,
    };
  }
}
