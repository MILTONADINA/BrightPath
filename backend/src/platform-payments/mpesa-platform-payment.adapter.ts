import type { MpesaSubscriptionProviderConfig } from '../finance/subscription-mpesa-provider.helper';
import { normalizeMpesaSubscriptionPhone } from '../finance/subscription-mpesa-provider.helper';
import type {
  MpesaPlatformConfirmation,
  MpesaPlatformInitiation,
  PlatformPaymentBinding,
  PlatformPaymentExpected,
  PlatformPaymentProvider,
  PlatformPaymentRuntime,
  PlatformPaymentTransport,
} from './platform-payment-contract';
import {
  equal,
  fingerprint,
  object,
  parseCallback,
  refuse,
  text,
  validateExpected,
} from './platform-payment-helper';

export interface MpesaPlatformCustody extends MpesaSubscriptionProviderConfig {
  callbackSecret: string;
}

/** Daraja callback bytes are a hint, never signed financial evidence. */
export class MpesaPlatformPaymentAdapter implements PlatformPaymentProvider {
  readonly id = 'mpesa';
  readonly merchant: string;

  constructor(
    private readonly runtime: PlatformPaymentRuntime,
    private readonly custody: MpesaPlatformCustody | null,
    private readonly initiation: MpesaPlatformInitiation,
    private readonly transport: PlatformPaymentTransport,
    private readonly confirmation: MpesaPlatformConfirmation,
  ) {
    this.merchant = custody?.shortcode ?? '';
  }

  assertConfigured(): void {
    if (
      this.runtime.mode !== 'practice' ||
      !this.custody ||
      this.custody.environment !== 'sandbox' ||
      !this.custody.consumerKey ||
      !this.custody.consumerSecret ||
      !this.custody.passkey ||
      !/^\d{5,10}$/.test(this.merchant) ||
      this.custody.callbackSecret.length < 32
    )
      refuse('PROVIDER_NOT_CONFIGURED');
    let url: URL;
    try {
      url = new URL(this.custody.callbackUrl);
    } catch {
      return refuse('PROVIDER_NOT_CONFIGURED');
    }
    const presented = url.searchParams.get('s');
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !presented ||
      !equal(presented, this.custody.callbackSecret)
    )
      refuse('PROVIDER_NOT_CONFIGURED');
  }

  async create(expected: PlatformPaymentExpected, phone?: string) {
    this.assertConfigured();
    if (!this.initiation.assertSandbox(this.custody!))
      refuse('PROVIDER_NOT_CONFIGURED');
    validateExpected(expected);
    if (expected.country !== 'KE' || expected.currency !== 'KES')
      refuse('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
    if (BigInt(expected.amountMinor) % 100n !== 0n)
      refuse('WHOLE_KES_REQUIRED');
    if (BigInt(expected.amountMinor) > 1000000000n)
      refuse('PROVIDER_AMOUNT_INVALID');
    const normalized = normalizeMpesaSubscriptionPhone(phone ?? '');
    if (!/^254[17][0-9]{8}$/.test(normalized))
      refuse('PLATFORM_PAYMENT_PHONE_INVALID');
    const started = await this.initiation.initiate(
      expected.tenantId,
      expected.invoiceId,
      normalized,
    );
    return {
      providerRef: text(started.checkout_request_id),
      merchantRequestId: text(started.merchant_request_id),
    };
  }

  callback(raw: Buffer, signature?: string) {
    this.assertConfigured();
    if (!signature || !equal(signature, this.custody!.callbackSecret))
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const callback = object(object(parseCallback(raw).Body).stkCallback);
    const providerRef = text(callback.CheckoutRequestID);
    return {
      providerRef,
      merchantRequestId: text(callback.MerchantRequestID),
      evidence: 'query_only' as const,
      eventId: `stk:${providerRef}:${text(String(callback.ResultCode))}`,
      fingerprint: fingerprint(raw),
    };
  }

  async reconcile(
    expected: PlatformPaymentExpected,
    binding: PlatformPaymentBinding,
  ) {
    this.assertConfigured();
    validateExpected(expected);
    if (expected.country !== 'KE' || expected.currency !== 'KES')
      refuse('PLATFORM_PAYMENT_PROVIDER_MISMATCH');
    if (BigInt(expected.amountMinor) % 100n !== 0n)
      refuse('WHOLE_KES_REQUIRED');
    if (BigInt(expected.amountMinor) > 1000000000n)
      refuse('PROVIDER_AMOUNT_INVALID');
    const query = await this.query(binding);
    if (
      query.CheckoutRequestID !== binding.providerRef ||
      query.MerchantRequestID !== binding.merchantRequestId ||
      query.ResponseCode !== '0'
    )
      return refuse('PLATFORM_PAYMENT_UNVERIFIED');
    const digest = fingerprint(JSON.stringify(query));
    if (query.ResultCode === '0' || query.ResultCode === 0) {
      const evidence = await this.confirmation.read(binding);
      if (!evidence)
        return {
          status: 'indeterminate' as const,
          eventId: `query:${digest}`,
          fingerprint: digest,
        };
      if (
        evidence.providerRef !== binding.providerRef ||
        evidence.merchantRequestId !== binding.merchantRequestId ||
        evidence.merchant !== this.merchant ||
        evidence.amountMinor !== expected.amountMinor ||
        evidence.currency !== expected.currency ||
        evidence.invoiceId !== expected.invoiceId ||
        evidence.paymentId !== expected.paymentId ||
        !evidence.receipt
      )
        return refuse('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
      return {
        status: 'paid' as const,
        eventId: `query:${digest}`,
        fingerprint: digest,
      };
    }
    // Uncatalogued result codes/outages cannot prove non-collection.
    return {
      status: 'indeterminate' as const,
      eventId: `query:${digest}`,
      fingerprint: digest,
    };
  }

  private async query(binding: PlatformPaymentBinding) {
    const config = this.custody!;
    const oauth = await this.request(
      '/oauth/v1/generate?grant_type=client_credentials',
      {
        Authorization: `Basic ${Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString('base64')}`,
      },
    );
    const accessToken = text(oauth.access_token);
    const timestamp = this.runtime
      .now()
      .toISOString()
      .replace(/[-T:.Z]/g, '')
      .slice(0, 14);
    const password = Buffer.from(
      `${this.merchant}${config.passkey}${timestamp}`,
    ).toString('base64');
    return this.request(
      '/mpesa/stkpushquery/v1/query',
      {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      JSON.stringify({
        BusinessShortCode: this.merchant,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: text(binding.providerRef),
      }),
    );
  }

  private async request(
    path: string,
    headers: Record<string, string>,
    body?: string,
  ) {
    let result;
    try {
      result = await this.transport.request({
        method: body === undefined ? 'GET' : 'POST',
        url: `https://sandbox.safaricom.co.ke${path}`,
        headers,
        body,
        timeoutMs: 15000,
      });
    } catch {
      return refuse('PROVIDER_OUTCOME_UNKNOWN');
    }
    if (result.status !== 200) return refuse('PROVIDER_OUTCOME_UNKNOWN');
    return object(result.body);
  }
}
