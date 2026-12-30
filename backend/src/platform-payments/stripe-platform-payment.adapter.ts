import { createHmac } from 'node:crypto';
import type {
  PlatformPaymentBinding,
  PlatformPaymentExpected,
  PlatformPaymentProvider,
  PlatformPaymentRuntime,
  PlatformPaymentTransport,
  StripePlatformInitiation,
} from './platform-payment-contract';
import {
  equal,
  fingerprint,
  object,
  parseCallback,
  refuse,
  text,
  validateExpected,
  isExactUnits,
  withinFiveMinutes,
} from './platform-payment-helper';
import { beforeSend } from './platform-payment-failure';

export interface StripePlatformCustody {
  merchant: string;
  secretKey: string;
  webhookSecret: string;
}

/** Practice-only projection over the existing subscription collection service. */
export class StripePlatformPaymentAdapter implements PlatformPaymentProvider {
  readonly id = 'stripe';
  readonly merchant: string;

  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    private readonly custody: StripePlatformCustody | null,
    private readonly initiation: StripePlatformInitiation,
    private readonly transport: PlatformPaymentTransport,
  ) {
    this.custody = custody ? Object.freeze({ ...custody }) : null;
    this.merchant = custody?.merchant ?? '';
  }

  assertConfigured(): void {
    if (
      this.runtime.mode !== 'practice' ||
      !this.custody ||
      !/^acct_[A-Za-z0-9]+$/.test(this.merchant) ||
      !/^sk_test_\S+$/.test(this.custody.secretKey) ||
      !/^whsec_\S+$/.test(this.custody.webhookSecret)
    )
      refuse('PROVIDER_NOT_CONFIGURED');
  }

  async preflight(expected: PlatformPaymentExpected) {
    this.assertConfigured();
    if (!this.initiation.assertSandbox(this.custody!))
      refuse('PROVIDER_NOT_CONFIGURED');
    validateExpected(expected);
    if (expected.country === 'KE' || expected.currency !== 'USD')
      refuse('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
    if (BigInt(expected.amountMinor) > 99999999n)
      refuse('PROVIDER_AMOUNT_INVALID');
    await this.account();
  }

  async create(expected: PlatformPaymentExpected) {
    await beforeSend(() => this.preflight(expected));
    const started = await this.initiation.initiate(
      expected.tenantId,
      expected.invoiceId,
      expected,
    );
    return {
      providerRef: text(started.payment_intent_id),
      merchantRequestId: '',
    };
  }

  async recover(expected: PlatformPaymentExpected) {
    this.assertConfigured();
    if (!this.initiation.assertSandbox(this.custody!))
      return refuse('PROVIDER_NOT_CONFIGURED');
    return this.initiation.recover ? this.initiation.recover(expected) : null;
  }

  callback(raw: Buffer, signature?: string) {
    this.assertConfigured();
    if (raw.length > 65536 || !signature || signature.length > 8192)
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const fields = signature.split(',').map((v) => v.trim().split('='));
    const timestamps = fields.filter(([name]) => name === 't');
    const stamp = timestamps[0]?.[1] ?? '';
    if (
      timestamps.length !== 1 ||
      !/^[0-9]{1,12}$/.test(stamp) ||
      !withinFiveMinutes(this.runtime.now(), stamp)
    )
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const digest = createHmac('sha256', this.custody!.webhookSecret)
      .update(stamp)
      .update('.')
      .update(raw)
      .digest('hex');
    if (
      !fields.some(
        ([name, value]) =>
          name === 'v1' && /^[a-f0-9]{64}$/.test(value) && equal(digest, value),
      )
    )
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const event = parseCallback(raw);
    if (
      event.livemode !== false ||
      (event.account !== undefined && event.account !== this.merchant) ||
      ![
        'payment_intent.succeeded',
        'payment_intent.payment_failed',
        'payment_intent.canceled',
        'payment_intent.processing',
      ].includes(text(event.type))
    )
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const intent = object(object(event.data).object);
    const { tenant_id: tenantId, subscription_payment_id: paymentId } = object(
      intent.metadata ?? {},
    );
    return {
      ...(typeof tenantId === 'string' && typeof paymentId === 'string'
        ? { signedFor: { tenantId, paymentId } }
        : {}),
      providerRef: text(intent.id),
      merchantRequestId: '',
      evidence: 'signed_callback' as const,
      eventId: text(event.id),
      fingerprint: fingerprint(raw),
    };
  }

  async reconcile(
    expected: PlatformPaymentExpected,
    binding: PlatformPaymentBinding,
  ) {
    this.assertConfigured();
    validateExpected(expected);
    await this.account();
    if (expected.country === 'KE' || expected.currency !== 'USD')
      refuse('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
    if (BigInt(expected.amountMinor) > 99999999n)
      refuse('PROVIDER_AMOUNT_INVALID');
    const intent = await this.read(
      `/payment_intents/${encodeURIComponent(text(binding.providerRef))}`,
    );
    const metadata = object(intent.metadata);
    if (
      intent.id !== binding.providerRef ||
      intent.livemode !== false ||
      metadata.tenant_id !== expected.tenantId ||
      metadata.invoice_id !== expected.invoiceId ||
      metadata.subscription_payment_id !== expected.paymentId
    )
      return refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    const digest = fingerprint(JSON.stringify(intent));
    const identity = { eventId: `query:${digest}`, fingerprint: digest };
    // Our intent with other money is recorded for reconciliation, never paid.
    const mismatch = this.mismatch(intent, expected);
    if (mismatch)
      return { status: 'indeterminate' as const, mismatch, ...identity };
    return { status: this.status(intent), ...identity };
  }

  /** A part capture only shows on the received amount of a succeeded intent. */
  private mismatch(
    intent: Record<string, unknown>,
    expected: PlatformPaymentExpected,
  ) {
    if (intent.currency !== expected.currency.toLowerCase())
      return 'currency_mismatch' as const;
    if (
      !isExactUnits(intent.amount, expected.amountMinor) ||
      (intent.status === 'succeeded' &&
        !isExactUnits(intent.amount_received, expected.amountMinor))
    )
      return 'amount_mismatch' as const;
    return undefined;
  }

  private status(intent: Record<string, unknown>) {
    if (intent.status === 'succeeded') return 'paid' as const;
    if (intent.status === 'canceled') return 'failed' as const;
    if (
      [
        'processing',
        'requires_action',
        'requires_capture',
        'requires_confirmation',
        'requires_payment_method',
      ].includes(text(intent.status))
    )
      return 'pending' as const;
    return refuse('PLATFORM_PAYMENT_UNVERIFIED');
  }

  private async account() {
    if ((await this.read('/account')).id !== this.merchant)
      refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  }

  private async read(path: string) {
    let result;
    try {
      result = await this.transport.request({
        method: 'GET',
        url: `https://api.stripe.com/v1${path}`,
        headers: { Authorization: `Bearer ${this.custody!.secretKey}` },
        timeoutMs: 15000,
      });
    } catch {
      return refuse('PROVIDER_OUTCOME_UNKNOWN');
    }
    if (result.status !== 200) return refuse('PROVIDER_OUTCOME_UNKNOWN');
    return object(result.body);
  }
}
