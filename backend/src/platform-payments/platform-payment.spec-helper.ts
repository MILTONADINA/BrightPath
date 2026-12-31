import axios from 'axios';
import { createHmac } from 'node:crypto';
import type {
  MpesaPlatformInitiation,
  PlatformPaymentExpected,
  PlatformPaymentRuntime,
  PlatformPaymentScope,
  PlatformPaymentTransport,
  StripePlatformInitiation,
} from './platform-payment-contract';
import type {
  PlatformPaymentJournalEntry,
  PlatformPaymentJournalPort,
} from './platform-payment-ledger';
import { refuse } from './platform-payment-helper';
import { JOURNAL_COLUMNS } from './platform-payment-journal-row';
import type {
  MpesaCallbackReceipt,
  MpesaCallbackStore,
} from './mpesa-platform-callback';

/** jsonb returns object keys shortest first, then bytewise: never insertion order. */
export function asJsonb<T>(value: T): T {
  if (Array.isArray(value)) return value.map(asJsonb) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(
        ([a], [b]) =>
          Buffer.byteLength(a) - Buffer.byteLength(b) ||
          Buffer.compare(Buffer.from(a), Buffer.from(b)),
      )
      .map(([key, entry]) => [key, asJsonb(entry)]),
  ) as T;
}

/** The journal row an INSERT's parameters would store, with its quote joined. */
export function storedRow(
  values: unknown[],
  quote: PlatformPaymentExpected,
): Record<string, unknown> {
  const [tenantId, schoolId, paymentId, sequence, provider, merchant] = values;
  return {
    tenant_id: tenantId,
    school_id: schoolId,
    payment_id: paymentId,
    sequence,
    provider,
    merchant,
    ...Object.fromEntries(
      JOURNAL_COLUMNS.map((name, index) => [name, values[index + 6]]),
    ),
    invoice_id: quote.invoiceId,
    quote_id: quote.quoteId,
    country: quote.country,
    currency: quote.currency,
    amount_minor: quote.amountMinor,
  };
}

/** What the quote table answers for a fake pool. */
export function quoteRow(quote: PlatformPaymentExpected) {
  return {
    payment_id: quote.paymentId,
    tenant_id: quote.tenantId,
    school_id: quote.schoolId,
    invoice_id: quote.invoiceId,
    quote_id: quote.quoteId,
    country: quote.country,
    currency: quote.currency,
    amount_minor: quote.amountMinor,
  };
}

/** TEST ONLY receipt store; the runtime binding is PostgreSQL. */
export class MemoryMpesaCallbacks implements MpesaCallbackStore {
  receipts: MpesaCallbackReceipt[] = [];
  constructor(private readonly journal: MemoryJournal) {}
  locate(merchant: string, digest: string) {
    const first = this.journal.events[0];
    return Promise.resolve(
      first?.kind === 'reserved' &&
        first.record.merchant === merchant &&
        this.journal.events.some(
          (entry) =>
            entry.kind === 'dispatched' && entry.callbackDigest === digest,
        )
        ? asJsonb(first.record.expected)
        : null,
    );
  }
  record(receipt: MpesaCallbackReceipt) {
    this.receipts.push(structuredClone(receipt));
    return Promise.resolve();
  }
}

export const expected: PlatformPaymentExpected = {
  paymentId: '11111111-1111-4111-8111-111111111111',
  tenantId: '22222222-2222-4222-8222-222222222222',
  schoolId: '33333333-3333-4333-8333-333333333333',
  invoiceId: '44444444-4444-4444-8444-444444444444',
  quoteId: 'quote-1',
  country: 'GH',
  currency: 'USD',
  amountMinor: '10000',
};
export const runtime: PlatformPaymentRuntime = {
  mode: 'practice',
  now: () => new Date('2026-12-22T09:00:00Z'),
};
export const stripeCustody = {
  merchant: 'acct_test1',
  secretKey: ['sk', 'test', 'fixture'].join('_'),
  webhookSecret: ['whsec', 'test'].join('_'),
};
export const mpesaCustody = {
  consumerKey: 'test-key-1',
  consumerSecret: 'test-secret-1',
  passkey: 'test-key-2',
  shortcode: '174379',
  environment: 'sandbox' as const,
  callbackSecret: 's'.repeat(32),
  callbackUrl: `https://callback.example.test/platform-payments/mpesa?s=${'s'.repeat(32)}`,
};
export function stripeIntent() {
  return {
    id: 'pi_test1',
    amount: 10000,
    amount_received: 10000,
    currency: 'usd',
    livemode: false,
    status: 'succeeded',
    metadata: {
      tenant_id: expected.tenantId,
      invoice_id: expected.invoiceId,
      subscription_payment_id: expected.paymentId,
    },
  };
}
export function stripeEvent(type = 'payment_intent.succeeded') {
  return Buffer.from(
    JSON.stringify({
      id: 'evt_test1',
      type,
      livemode: false,
      data: { object: stripeIntent() },
    }),
  );
}
export function signed(raw: Buffer, stamp = runtime.now().getTime() / 1000) {
  const digest = createHmac('sha256', stripeCustody.webhookSecret)
    .update(`${stamp}.`)
    .update(raw)
    .digest('hex');
  return `t=${stamp},v1=${digest}`;
}
export const stripeInitiation: StripePlatformInitiation = {
  assertSandbox: jest.fn().mockReturnValue(true),
  initiate: jest.fn().mockResolvedValue({
    success: true,
    payment_intent_id: 'pi_test1',
    client_secret: 'test-secret-1',
    publishable_key: 'test-key-1',
  }),
};
export const mpesaInitiation: MpesaPlatformInitiation = {
  assertSandbox: jest.fn().mockReturnValue(true),
  initiate: jest.fn().mockResolvedValue({
    success: true,
    checkout_request_id: 'checkout-1',
    merchant_request_id: 'merchant-1',
    message: 'Pending',
  }),
};
export const kenya: PlatformPaymentExpected = {
  ...expected,
  country: 'KE',
  currency: 'KES',
  amountMinor: '750000',
};
export const mpesaBinding = {
  providerRef: 'checkout-1',
  merchantRequestId: 'merchant-1',
};
export function mpesaCallback(code = 0, amount = 7500) {
  return Buffer.from(
    JSON.stringify({
      Body: {
        stkCallback: {
          CheckoutRequestID: 'checkout-1',
          MerchantRequestID: 'merchant-1',
          ResultCode: code,
          CallbackMetadata: { Item: [{ Name: 'Amount', Value: amount }] },
        },
      },
    }),
  );
}
/** Document-shaped transport simulators; they make no network requests. */
export class StripeSimulator implements PlatformPaymentTransport {
  calls: Parameters<PlatformPaymentTransport['request']>[0][] = [];
  intent: unknown = stripeIntent();
  account = stripeCustody.merchant;
  httpStatus = 200;
  fail = false;
  request(input: Parameters<PlatformPaymentTransport['request']>[0]) {
    this.calls.push(input);
    if (this.fail) return Promise.reject(new Error('simulated response loss'));
    return Promise.resolve({
      status: this.httpStatus,
      body: input.url.endsWith('/account') ? { id: this.account } : this.intent,
    });
  }
}
export class MpesaSimulator implements PlatformPaymentTransport {
  calls: Parameters<PlatformPaymentTransport['request']>[0][] = [];
  result: unknown = {
    CheckoutRequestID: 'checkout-1',
    MerchantRequestID: 'merchant-1',
    ResponseCode: '0',
    ResultCode: '0',
  };
  oauth: unknown = { access_token: 'test-token-1' };
  httpStatus = 200;
  fail = false;
  request(input: Parameters<PlatformPaymentTransport['request']>[0]) {
    this.calls.push(input);
    if (this.fail) return Promise.reject(new Error('simulated response loss'));
    return Promise.resolve({
      status: this.httpStatus,
      body: input.method === 'GET' ? this.oauth : this.result,
    });
  }
}

type Sent = Parameters<PlatformPaymentTransport['request']>[0];

/** TEST ONLY: replaces the wrapped Stripe client; the simulator answers it. */
export function replaceStripeClient(transport: PlatformPaymentTransport) {
  const answer = async (input: Sent) => {
    const result = await transport.request(input);
    if (result.status !== 200)
      throw Object.assign(new Error('provider refused'), {
        response: { status: result.status, data: result.body },
      });
    return { data: result.body };
  };
  const text = (headers: object = {}) =>
    Object.fromEntries(
      Object.entries(headers).map(([name, value]) => [name, String(value)]),
    );
  jest.spyOn(axios, 'post').mockImplementation((url, body, config) =>
    answer({
      method: 'POST',
      url,
      body: String(body),
      headers: text(config?.headers),
      timeoutMs: config!.timeout!,
    }),
  );
  jest.spyOn(axios, 'get').mockImplementation((url, config) =>
    answer({
      method: 'GET',
      url,
      headers: text(config?.headers),
      timeoutMs: config!.timeout!,
    }),
  );
}

/** TEST ONLY: replaces fetch, the M-Pesa subscription helper's client. */
export function replaceFetch(transport: PlatformPaymentTransport) {
  jest.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
    const result = await transport.request({
      method: init?.method === 'POST' ? 'POST' : 'GET',
      url:
        typeof url === 'string' ? url : url instanceof URL ? url.href : url.url,
      headers: Object.fromEntries(new Headers(init?.headers)),
      body: typeof init?.body === 'string' ? init.body : undefined,
      timeoutMs: 15000,
    });
    return new Response(JSON.stringify(result.body), { status: result.status });
  });
}

/** TEST ONLY. This is not persistence or a production fallback. */
export class MemoryJournal implements PlatformPaymentJournalPort {
  events: PlatformPaymentJournalEntry[] = [];
  transact<T>(
    scope: PlatformPaymentScope,
    change: (events: readonly PlatformPaymentJournalEntry[]) => {
      entries: PlatformPaymentJournalEntry[];
      value: T;
    },
  ): Promise<T> {
    const first = this.events[0];
    if (
      first?.kind === 'reserved' &&
      (scope.tenantId !== first.record.expected.tenantId ||
        scope.schoolId !== first.record.expected.schoolId ||
        scope.paymentId !== first.record.expected.paymentId)
    )
      return Promise.reject(new Error('PLATFORM_PAYMENT_NOT_FOUND'));
    try {
      const result = change(asJsonb(this.events));
      this.events.push(...structuredClone(result.entries));
      return Promise.resolve(result.value);
    } catch (error) {
      return Promise.reject(
        error instanceof Error ? error : new Error('Test journal failed'),
      );
    }
  }
  locate(provider: string, merchant: string) {
    const first = this.events[0];
    if (
      first?.kind !== 'reserved' ||
      first.record.provider !== provider ||
      first.record.merchant !== merchant
    )
      return Promise.reject(new Error('PLATFORM_PAYMENT_NOT_FOUND'));
    return Promise.resolve(asJsonb(first.record.expected));
  }
  locateReleased(
    provider: string,
    merchant: string,
    signedFor: { tenantId: string; paymentId: string },
  ) {
    const first = this.events[0];
    return Promise.resolve(
      first?.kind === 'reserved' &&
        first.record.provider === provider &&
        first.record.merchant === merchant &&
        first.record.expected.tenantId === signedFor.tenantId &&
        first.record.expected.paymentId === signedFor.paymentId &&
        this.events.some((entry) => entry.kind === 'released')
        ? asJsonb(first.record.expected)
        : null,
    );
  }
}
export function noJournal(): never {
  return refuse('PROVIDER_NOT_CONFIGURED');
}
