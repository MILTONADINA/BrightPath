import axios from 'axios';
import { StripeSandboxSubscriptionInitiation } from './stripe-sandbox-subscription';
import { MpesaSandboxSubscriptionInitiation } from './mpesa-sandbox-subscription';
import { PlatformSandboxDispatch } from './platform-payment-dispatch';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { PlatformPaymentService } from './platform-payment.service';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { MpesaPlatformCallbackIntake } from './mpesa-platform-callback';
import type { PlatformPaymentTransport } from './platform-payment-contract';
import {
  expected,
  kenya,
  MemoryJournal,
  MemoryMpesaCallbacks,
  runtime,
  stripeCustody,
  mpesaCustody,
  stripeIntent,
  mpesaCallback,
  signed,
  stripeEvent,
  replaceFetch,
  replaceStripeClient,
} from './platform-payment.spec-helper';

const publicPart = ['pk', 'test', 'fixture'].join('_');
function setup(terms = expected) {
  const journal = new MemoryJournal();
  const quotes = {
    load: jest.fn().mockResolvedValue(terms),
    assertOutstanding: jest.fn(),
  };
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  let status = 200;
  let intent: unknown = { ...stripeIntent(), client_secret: 'test-secret-1' };
  const calls: Parameters<PlatformPaymentTransport['request']>[0][] = [];
  const transport: PlatformPaymentTransport = {
    request: jest.fn(async (input) => {
      calls.push(input);
      return {
        status,
        body: input.url.endsWith('/account')
          ? { id: stripeCustody.merchant }
          : input.url.includes('stripe.com')
            ? intent
            : input.method === 'GET'
              ? { access_token: 'test-token-1' }
              : input.url.includes('stkpushquery')
                ? {
                    CheckoutRequestID: 'checkout-1',
                    MerchantRequestID: 'merchant-1',
                    ResponseCode: '0',
                    ResultCode: '0',
                  }
                : {
                    ResponseCode: '0',
                    CheckoutRequestID: 'checkout-1',
                    MerchantRequestID: 'merchant-1',
                    CustomerMessage: 'Pending',
                  },
      };
    }),
  };
  replaceStripeClient(transport);
  replaceFetch(transport);
  const stripe = new StripeSandboxSubscriptionInitiation(
    runtime,
    stripeCustody,
    publicPart,
    quotes,
    journal,
    transport,
  );
  const mpesa = new MpesaSandboxSubscriptionInitiation(
    runtime,
    mpesaCustody,
    quotes,
    journal,
  );
  return {
    journal,
    quotes,
    ledger,
    transport,
    calls,
    stripe,
    mpesa,
    setStatus: (value: number) => {
      status = value;
    },
    setIntent: (value: unknown) => {
      intent = value;
    },
  };
}

describe('concrete sandbox initiation bindings using the existing subscription helpers', () => {
  it('binds immutable custody snapshots and refuses incomplete concrete custody before any request', async () => {
    const f = setup();
    const original = { ...stripeCustody };
    const stripe = new StripeSandboxSubscriptionInitiation(
      runtime,
      original,
      publicPart,
      f.quotes,
      f.journal,
      f.transport,
    );
    original.secretKey = 'test-key-1';
    expect(stripe.assertSandbox(stripeCustody)).toBe(true);
    const mobileOriginal = { ...mpesaCustody };
    const mobile = new MpesaSandboxSubscriptionInitiation(
      runtime,
      mobileOriginal,
      f.quotes,
      f.journal,
    );
    mobileOriginal.callbackUrl = 'https://other.example.test/';
    expect(mobile.assertSandbox(mpesaCustody)).toBe(true);
    for (const custody of [
      { ...mpesaCustody, callbackUrl: 'http://callback.example.test/' },
      { ...mpesaCustody, callbackSecret: 'test-secret-1' },
      { ...mpesaCustody, consumerKey: '' },
    ]) {
      const candidate = new MpesaSandboxSubscriptionInitiation(
        runtime,
        custody,
        f.quotes,
        f.journal,
      );
      await expect(
        candidate.initiate(
          kenya.tenantId,
          kenya.invoiceId,
          '254711111111',
          kenya,
        ),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
    }
    const noWebhook = new StripeSandboxSubscriptionInitiation(
      runtime,
      { ...stripeCustody, webhookSecret: '' },
      publicPart,
      f.quotes,
      f.journal,
      f.transport,
    );
    await expect(noWebhook.checkout(expected)).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    expect(f.calls).toEqual([]);
  });
  it('INV-MONEY-271 sends a card create through the wrapped client, never the platform transport', async () => {
    const f = setup();
    const wrapped = jest.spyOn(axios, 'post').mockResolvedValue({
      data: { ...stripeIntent(), client_secret: 'test-secret-1' },
    });
    await f.ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await f.ledger.claim(expected);
    await f.stripe.initiate(expected.tenantId, expected.invoiceId, expected);
    expect(wrapped).toHaveBeenCalledTimes(1);
    expect(f.calls.map((call) => call.method)).toEqual(['GET']);
    wrapped.mockRestore();
  });
  it('INV-MONEY-271 sends an M-Pesa prompt through fetch even when handed a transport', async () => {
    const f = setup(kenya);
    const wrapped = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response('{"access_token":"test-token-1"}'))
      .mockResolvedValueOnce(
        new Response(
          '{"ResponseCode":"0","CheckoutRequestID":"checkout-1","MerchantRequestID":"merchant-1","CustomerMessage":"Pending"}',
        ),
      );
    await f.ledger.reserve(kenya, 'mpesa', mpesaCustody.shortcode);
    await f.ledger.claim(kenya);
    const initiation: MpesaSandboxSubscriptionInitiation = Reflect.construct(
      MpesaSandboxSubscriptionInitiation,
      [runtime, mpesaCustody, f.quotes, f.journal, f.transport],
    );
    await initiation.initiate(
      kenya.tenantId,
      kenya.invoiceId,
      '254711111111',
      kenya,
    );
    expect(f.calls).toEqual([]);
    expect(wrapped).toHaveBeenCalledTimes(2);
    wrapped.mockRestore();
  });
  it('collects Stripe cards with exact reservation metadata and recovers checkout without journalling secrets', async () => {
    const f = setup();
    const adapter = new StripePlatformPaymentAdapter(
      runtime,
      stripeCustody,
      f.stripe,
      f.transport,
    );
    const service = new PlatformPaymentService(
      runtime,
      [adapter],
      f.quotes,
      f.ledger,
    );
    expect(
      (await service.collect(expected, 'stripe')).binding?.providerRef,
    ).toBe('pi_test1');
    const post = f.calls.find((call) => call.method === 'POST')!;
    expect(Object.fromEntries(new URLSearchParams(post.body))).toEqual({
      amount: '10000',
      currency: 'usd',
      'metadata[tenant_id]': expected.tenantId,
      'metadata[invoice_id]': expected.invoiceId,
      'metadata[subscription_payment_id]': expected.paymentId,
      'payment_method_types[]': 'card',
    });
    expect(post.headers['Idempotency-Key']).toBe(expected.paymentId);
    expect(post.headers.Authorization).toBe(
      `Bearer ${stripeCustody.secretKey}`,
    );
    expect(await f.stripe.checkout(expected)).toEqual({
      payment_intent_id: 'pi_test1',
      client_secret: 'test-secret-1',
      publishable_key: publicPart,
    });
    await service.collect(expected, 'stripe');
    expect(f.calls.filter((call) => call.method === 'POST')).toHaveLength(1);
    expect(JSON.stringify(f.journal.events)).not.toMatch(
      /client_secret|publishable_key|test-secret-1/,
    );
    expect(
      (await service.callback('stripe', stripeEvent(), signed(stripeEvent())))
        .status,
    ).toBe('paid');
  });
  it('collects M-Pesa with exact original reservation, correlated callback and server amount, then verifies through the authenticated status query', async () => {
    const f = setup(kenya);
    const adapter = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      f.mpesa,
      f.transport,
    );
    const service = new PlatformPaymentService(
      runtime,
      [adapter],
      f.quotes,
      f.ledger,
      new MpesaPlatformCallbackIntake(
        runtime,
        adapter,
        f.ledger,
        new MemoryMpesaCallbacks(f.journal),
      ),
    );
    await service.collect(kenya, 'mpesa', '0711111111');
    const post = f.calls.find((call) =>
      call.url.endsWith('/mpesa/stkpush/v1/processrequest'),
    )!;
    const body = JSON.parse(post.body!);
    expect(body).toMatchObject({
      BusinessShortCode: mpesaCustody.shortcode,
      TransactionType: 'CustomerPayBillOnline',
      Amount: 7500,
      PartyA: '254711111111',
      PartyB: mpesaCustody.shortcode,
      PhoneNumber: '254711111111',
      AccountReference: `INV-${kenya.invoiceId.slice(0, 8)}`,
    });
    expect(Buffer.from(body.Password, 'base64').toString()).toBe(
      `${mpesaCustody.shortcode}${mpesaCustody.passkey}${body.Timestamp}`,
    );
    const url = new URL(body.CallBackURL);
    expect(url.searchParams.get('reservation_id')).toBe(kenya.paymentId);
    expect(url.searchParams.get('reservation_tenant')).toBe(kenya.tenantId);
    expect(url.searchParams.get('reservation_invoice')).toBe(kenya.invoiceId);
    expect(url.searchParams.get('s')).toBe(mpesaCustody.callbackSecret);
    expect(
      (
        await service.callback(
          'mpesa',
          mpesaCallback(),
          mpesaCustody.callbackSecret,
          url.searchParams.get('correlation')!,
        )
      ).status,
    ).toBe('paid');
    expect(
      f.calls.every((call) =>
        call.url.startsWith('https://sandbox.safaricom.co.ke/'),
      ),
    ).toBe(true);
    await expect(
      f.mpesa.initiate(kenya.tenantId, kenya.invoiceId, '254711111111', kenya),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    expect(
      f.calls.filter((call) => call.url.includes('processrequest')),
    ).toHaveLength(1);
  });
  it.each(['stripe', 'mpesa'] as const)(
    'refuses release runtime and swapped %s custody without I/O',
    async (provider) => {
      const f = setup();
      const candidate =
        provider === 'stripe'
          ? new StripeSandboxSubscriptionInitiation(
              { ...runtime, mode: 'release' },
              stripeCustody,
              publicPart,
              f.quotes,
              f.journal,
              f.transport,
            )
          : new MpesaSandboxSubscriptionInitiation(
              { ...runtime, mode: 'release' },
              mpesaCustody,
              f.quotes,
              f.journal,
            );
      if (provider === 'stripe') {
        await expect(
          candidate.initiate(expected.tenantId, expected.invoiceId, undefined),
        ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
        expect(
          f.stripe.assertSandbox({ ...stripeCustody, secretKey: 'test-key-1' }),
        ).toBe(false);
      } else {
        await expect(
          candidate.initiate(
            expected.tenantId,
            expected.invoiceId,
            '254711111111',
          ),
        ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
        expect(
          f.mpesa.assertSandbox({
            ...mpesaCustody,
            callbackUrl: 'https://other.example.test/',
          }),
        ).toBe(false);
      }
      expect(f.calls).toEqual([]);
    },
  );
  it('does not accept a missing/swapped quote, unclaimed attempt, reused dispatch or release dispatch', async () => {
    const f = setup(),
      dispatch = new PlatformSandboxDispatch(runtime, f.quotes, f.journal);
    await expect(
      dispatch.take(expected.tenantId, expected.invoiceId),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(
      dispatch.take('other', expected.invoiceId, expected),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(
      dispatch.take(expected.tenantId, 'other', expected),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    f.quotes.load.mockResolvedValueOnce({ ...expected, quoteId: 'other' });
    await expect(
      dispatch.take(expected.tenantId, expected.invoiceId, expected),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(
      dispatch.take(expected.tenantId, expected.invoiceId, expected),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    await expect(
      new PlatformSandboxDispatch(
        { ...runtime, mode: 'release' },
        f.quotes,
        f.journal,
      ).take(expected.tenantId, expected.invoiceId, expected),
    ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
  });
  it('preserves uncertainty after a lost initiation reply and never sends again', async () => {
    const f = setup(kenya);
    await f.ledger.reserve(kenya, 'mpesa', mpesaCustody.shortcode);
    await f.ledger.claim(kenya);
    jest
      .mocked(f.transport.request)
      .mockRejectedValueOnce(new Error('response lost'));
    await expect(
      f.mpesa.initiate(kenya.tenantId, kenya.invoiceId, '254711111111', kenya),
    ).rejects.toThrow();
    await expect(
      f.mpesa.initiate(kenya.tenantId, kenya.invoiceId, '254711111111', kenya),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    expect(f.transport.request).toHaveBeenCalledTimes(1);
  });
  it('refuses non-200 create and account/checkout reads, missing binding and malformed checkout response', async () => {
    const f = setup();
    f.setStatus(503);
    await expect(f.stripe.checkout(expected)).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    f.setStatus(200);
    await expect(f.stripe.checkout(expected)).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    await f.ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await f.ledger.claim(expected);
    jest
      .mocked(f.transport.request)
      .mockResolvedValueOnce({ status: 200, body: { id: 'acct_wrong' } });
    await expect(
      f.stripe.initiate(expected.tenantId, expected.invoiceId, expected),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    jest
      .mocked(f.transport.request)
      .mockResolvedValueOnce({
        status: 200,
        body: { id: stripeCustody.merchant },
      })
      .mockResolvedValueOnce({ status: 503, body: {} });
    await expect(
      f.stripe.initiate(expected.tenantId, expected.invoiceId, expected),
    ).rejects.toThrow();
    await f.ledger.bind(expected, {
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    f.setIntent({ ...stripeIntent(), client_secret: null, status: 'canceled' });
    await expect(f.stripe.checkout(expected)).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    const other = new StripeSandboxSubscriptionInitiation(
      runtime,
      { ...stripeCustody, merchant: 'acct_other' },
      publicPart,
      f.quotes,
      f.journal,
      f.transport,
    );
    jest
      .mocked(f.transport.request)
      .mockResolvedValueOnce({ status: 200, body: { id: 'acct_other' } });
    await expect(other.checkout(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
  });
  it.each([
    { ...expected, currency: 'KES' as const },
    { ...expected, country: 'KE' },
    { ...expected, amountMinor: '100000000' },
  ])(
    'enforces Stripe native amount and currency on the concrete path',
    async (terms) => {
      const f = setup(terms);
      await f.ledger.reserve(terms, 'stripe', stripeCustody.merchant);
      await f.ledger.claim(terms);
      await expect(
        f.stripe.initiate(terms.tenantId, terms.invoiceId, terms),
      ).rejects.toThrow('PROVIDER_AMOUNT_INVALID');
    },
  );
  it.each([
    { ...kenya, country: 'GH' },
    { ...kenya, currency: 'USD' as const },
    { ...kenya, amountMinor: '750001' },
    { ...kenya, amountMinor: '1000000100' },
  ])(
    'enforces M-Pesa native amount/currency on the concrete path',
    async (terms) => {
      const f = setup(terms);
      await f.ledger.reserve(terms, 'mpesa', mpesaCustody.shortcode);
      await f.ledger.claim(terms);
      await expect(
        f.mpesa.initiate(
          terms.tenantId,
          terms.invoiceId,
          '254711111111',
          terms,
        ),
      ).rejects.toThrow('PROVIDER_AMOUNT_INVALID');
    },
  );
  it('refuses an invalid M-Pesa phone even when called without the outer adapter', async () => {
    const f = setup(kenya);
    await f.ledger.reserve(kenya, 'mpesa', mpesaCustody.shortcode);
    await f.ledger.claim(kenya);
    await expect(
      f.mpesa.initiate(kenya.tenantId, kenya.invoiceId, 'invalid', kenya),
    ).rejects.toThrow('PLATFORM_PAYMENT_PHONE_INVALID');
  });
});
