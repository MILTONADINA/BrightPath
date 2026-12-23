import {
  createStripeSubscriptionIntent,
  recoverStripeSubscriptionIntent,
  type StripeSubscriptionHttp,
} from '../finance/subscription-stripe-provider.helper';
import type {
  PlatformPaymentExpected,
  PlatformPaymentQuotePort,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
  PlatformPaymentTransport,
  StripePlatformInitiation,
} from './platform-payment-contract';
import type { StripePlatformCustody } from './stripe-platform-payment.adapter';
import type { PlatformPaymentJournalPort } from './platform-payment-ledger';
import { PlatformSandboxDispatch } from './platform-payment-dispatch';
import {
  equal,
  object,
  refuse,
  sameExpected,
  validateExpected,
} from './platform-payment-helper';
import { beforeSend } from './platform-payment-failure';

class StripeHttpFailure extends Error {
  readonly response: { status: number; data: unknown };
  constructor(status: number, data: unknown) {
    super('PROVIDER_OUTCOME_UNKNOWN');
    this.response = { status, data };
  }
}

/** Existing subscription provider helper, immutable dedicated custody and journal claim. */
export class StripeSandboxSubscriptionInitiation implements StripePlatformInitiation {
  private readonly custody: StripePlatformCustody;
  private readonly dispatch: PlatformSandboxDispatch;
  private readonly http: StripeSubscriptionHttp;

  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    custody: StripePlatformCustody,
    private readonly publishableKey: string,
    private readonly quotes: PlatformPaymentQuotePort,
    private readonly journal: PlatformPaymentJournalPort,
    transport: PlatformPaymentTransport,
  ) {
    this.custody = Object.freeze({ ...custody });
    this.dispatch = new PlatformSandboxDispatch(runtime, quotes, journal);
    this.http = {
      post: async (url, body, options) => {
        const result = await transport.request({
          method: 'POST',
          url,
          body,
          headers: options.headers,
          timeoutMs: options.timeout,
        });
        // The shared helper alone decides what a definitive rejection is.
        if (result.status !== 200)
          throw new StripeHttpFailure(result.status, result.body);
        return { data: result.body };
      },
      get: async (url, options) => {
        const result = await transport.request({
          method: 'GET',
          url,
          headers: options.headers,
          timeoutMs: options.timeout,
        });
        if (result.status !== 200) refuse('PROVIDER_OUTCOME_UNKNOWN');
        return { data: result.body };
      },
    };
  }

  assertSandbox(custody: { merchant: string; secretKey: string }) {
    return (
      this.runtime.mode === 'practice' &&
      /^sk_test_\S+$/.test(this.custody.secretKey) &&
      /^whsec_\S+$/.test(this.custody.webhookSecret) &&
      /^pk_test_\S+$/.test(this.publishableKey) &&
      /^acct_[A-Za-z0-9]+$/.test(this.custody.merchant) &&
      equal(this.custody.secretKey, custody.secretKey) &&
      this.custody.merchant === custody.merchant
    );
  }

  async initiate(
    tenantId: string,
    invoiceId: string,
    expected?: PlatformPaymentExpected,
  ) {
    await beforeSend(async () => {
      if (!this.assertSandbox(this.custody)) refuse('PROVIDER_NOT_CONFIGURED');
      await this.account();
    });
    const stored = await this.dispatch.take(tenantId, invoiceId, expected);
    const terms = await beforeSend(() => this.terms(stored));
    const intent = await createStripeSubscriptionIntent(
      terms,
      stored.paymentId,
      this.http,
      true,
    );
    return {
      success: true as const,
      payment_intent_id: intent.id,
      client_secret: intent.clientSecret!,
      publishable_key: this.publishableKey,
    };
  }

  /** Same-key retry is bounded by Stripe's documented minimum key retention. */
  async recover(expected: PlatformPaymentExpected) {
    if (!this.assertSandbox(this.custody)) refuse('PROVIDER_NOT_CONFIGURED');
    await this.account();
    const stored = await this.quotes.load(expected);
    // jsonb does not keep key order, so compare field by field.
    if (!sameExpected(expected, stored))
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    const bound = await this.journal.transact(expected, (events) => {
      const original = events[0];
      const dispatched = events.find((e) => e.kind === 'dispatched');
      if (
        original?.kind !== 'reserved' ||
        original.record.provider !== 'stripe' ||
        original.record.merchant !== this.custody.merchant ||
        !events.some((e) => e.kind === 'claimed') ||
        !dispatched
      )
        return refuse('PROVIDER_OUTCOME_UNKNOWN');
      const age =
        this.runtime.now().getTime() - new Date(dispatched.at).getTime();
      if (!Number.isFinite(age) || age < 0 || age >= 86400000)
        refuse('PROVIDER_OUTCOME_UNKNOWN');
      const entry = events.find((e) => e.kind === 'bound');
      return {
        entries: [],
        value: entry?.kind === 'bound' ? entry.binding : null,
      };
    });
    if (bound) return bound;
    // A create may be the first the provider sees: never for more than is due.
    await this.quotes.assertOutstanding(stored);
    const intent = await createStripeSubscriptionIntent(
      this.terms(stored),
      stored.paymentId,
      this.http,
      true,
    ).catch(() => {
      // An earlier intent may exist, so no refusal here frees the claim.
      return refuse('PROVIDER_OUTCOME_UNKNOWN');
    });
    return { providerRef: intent.id, merchantRequestId: '' };
  }

  /** Transient recovery projection only: never append client-secret bytes to history. */
  async checkout(scope: PlatformPaymentScope) {
    if (!this.assertSandbox(this.custody)) refuse('PROVIDER_NOT_CONFIGURED');
    await this.account();
    const expected = await this.quotes.load(scope);
    await this.quotes.assertOutstanding(scope);
    const binding = await this.journal.transact(scope, (events) => {
      const bound = events.find((e) => e.kind === 'bound');
      if (!bound || bound.kind !== 'bound')
        return refuse('PROVIDER_OUTCOME_UNKNOWN');
      const original = events[0];
      if (
        original?.kind !== 'reserved' ||
        original.record.merchant !== this.custody.merchant ||
        original.record.provider !== 'stripe'
      )
        return refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
      return { entries: [], value: bound.binding };
    });
    const intent = await recoverStripeSubscriptionIntent(
      this.terms(expected),
      binding.providerRef,
      this.http,
    );
    if (!intent.clientSecret || intent.status === 'canceled')
      refuse('PROVIDER_OUTCOME_UNKNOWN');
    return {
      payment_intent_id: intent.id,
      client_secret: intent.clientSecret,
      publishable_key: this.publishableKey,
    };
  }

  private terms(expected: PlatformPaymentExpected) {
    validateExpected(expected);
    if (
      expected.currency !== 'USD' ||
      expected.country === 'KE' ||
      BigInt(expected.amountMinor) > 99999999n
    )
      refuse('PROVIDER_AMOUNT_INVALID');
    return {
      secretKey: this.custody.secretKey,
      livemode: false,
      amountMinor: expected.amountMinor,
      currency: expected.currency,
      tenantId: expected.tenantId,
      invoiceId: expected.invoiceId,
      paymentId: expected.paymentId,
    };
  }

  private async account() {
    const result = await this.http.get('https://api.stripe.com/v1/account', {
      headers: { Authorization: `Bearer ${this.custody.secretKey}` },
      timeout: 15000,
    });
    if (object(result.data).id !== this.custody.merchant)
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  }
}
