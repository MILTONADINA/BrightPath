/** INV-MONEY-271 / INV-MONEY-002: exact minor units at each provider boundary. */
import { MpesaSandboxSubscriptionInitiation } from './mpesa-sandbox-subscription';
import { StripeSandboxSubscriptionInitiation } from './stripe-sandbox-subscription';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import type {
  PlatformPaymentExpected,
  PlatformPaymentTransport,
} from './platform-payment-contract';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import {
  expected,
  kenya,
  MemoryJournal,
  MpesaSimulator,
  mpesaCustody,
  replaceFetch,
  replaceStripeClient,
  runtime,
  signed,
  stripeCustody,
  stripeEvent,
  stripeInitiation,
  stripeIntent,
  StripeSimulator,
} from './platform-payment.spec-helper';

const phone = '254711111111';
const binding = { providerRef: 'pi_test1', merchantRequestId: '' };
const cardAmounts: [string, number][] = [
  ['1', 1],
  ['99', 99],
  ['100', 100],
  ['101', 101],
  ['99999999', 99999999],
];
const notExact: [string, unknown][] = [
  ['a string', '10000'],
  ['a fraction', 10000.5],
  ['an unsafe integer', 2 ** 53],
  ['null', null],
  ['a missing field', undefined],
  ['not a number', Number.NaN],
  ['a boolean', true],
];

async function claimed(terms: PlatformPaymentExpected, provider: string) {
  const journal = new MemoryJournal();
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  await ledger.reserve(
    terms,
    provider,
    provider === 'mpesa' ? mpesaCustody.shortcode : stripeCustody.merchant,
  );
  await ledger.claim(terms);
  return {
    journal,
    quotes: {
      load: () => Promise.resolve(terms),
      assertOutstanding: () => Promise.resolve(),
    },
  };
}

async function cardCreate(amountMinor: string) {
  const terms = { ...expected, amountMinor };
  const { journal, quotes } = await claimed(terms, 'stripe');
  const bodies: (string | undefined)[] = [];
  const transport: PlatformPaymentTransport = {
    request: (input) => {
      if (input.url.endsWith('/account'))
        return Promise.resolve({
          status: 200,
          body: { id: stripeCustody.merchant },
        });
      bodies.push(input.body);
      const wire = new URLSearchParams(input.body);
      return Promise.resolve({
        status: 200,
        body: {
          ...stripeIntent(),
          amount: JSON.parse(String(wire.get('amount'))) as number,
          client_secret: 'test-secret-1',
        },
      });
    },
  };
  replaceStripeClient(transport);
  const initiation = new StripeSandboxSubscriptionInitiation(
    runtime,
    stripeCustody,
    ['pk', 'test', 'fixture'].join('_'),
    quotes,
    journal,
    transport,
  );
  const run = initiation.initiate(terms.tenantId, terms.invoiceId, terms);
  return { run, bodies };
}

async function mobileCreate(amountMinor: string) {
  const terms = { ...kenya, amountMinor };
  const { journal, quotes } = await claimed(terms, 'mpesa');
  const transport = new MpesaSimulator();
  transport.oauth = { access_token: 'test-token-1' };
  transport.result = {
    ResponseCode: '0',
    CheckoutRequestID: 'checkout-1',
    MerchantRequestID: 'merchant-1',
    CustomerMessage: 'Pending',
  };
  replaceFetch(transport);
  const initiation = new MpesaSandboxSubscriptionInitiation(
    runtime,
    mpesaCustody,
    quotes,
    journal,
  );
  const run = initiation.initiate(
    terms.tenantId,
    terms.invoiceId,
    phone,
    terms,
  );
  return { run, transport };
}

function reconcile(amountMinor: string, patch: Record<string, unknown>) {
  const transport = new StripeSimulator();
  transport.intent = { ...stripeIntent(), ...patch };
  return new StripePlatformPaymentAdapter(
    runtime,
    stripeCustody,
    stripeInitiation,
    transport,
  ).reconcile({ ...expected, amountMinor }, binding);
}

const held = { status: 'indeterminate', mismatch: 'amount_mismatch' };

describe('card path: USD cents on the Stripe wire', () => {
  it.each(cardAmounts)('sends %s as amount=%i', async (amountMinor, wire) => {
    const { run, bodies } = await cardCreate(amountMinor);
    await run;
    expect(bodies).toHaveLength(1);
    expect(String(bodies[0]).split('&')).toContain(`amount=${wire}`);
  });
  it.each(['100000000', '9007199254740993'])(
    'refuses %s above the provider bound before a create',
    async (amountMinor) => {
      const { run, bodies } = await cardCreate(amountMinor);
      await expect(run).rejects.toThrow('PROVIDER_AMOUNT_INVALID');
      expect(bodies).toEqual([]);
    },
  );
  it.each(cardAmounts)(
    'verifies the exact provider integer for %s',
    async (amountMinor, value) => {
      await expect(
        reconcile(amountMinor, { amount: value, amount_received: value }),
      ).resolves.toMatchObject({ status: 'paid' });
      await expect(
        reconcile(amountMinor, { amount: value + 1, amount_received: value }),
      ).resolves.toMatchObject(held);
      await expect(
        reconcile(amountMinor, { amount: value, amount_received: value - 1 }),
      ).resolves.toMatchObject(held);
    },
  );
  it.each(notExact)('holds %s as the intent amount', async (_, value) => {
    await expect(reconcile('10000', { amount: value })).resolves.toMatchObject(
      held,
    );
  });
  it.each(notExact)('holds %s as the received amount', async (_, value) => {
    await expect(
      reconcile('10000', { amount_received: value }),
    ).resolves.toMatchObject(held);
  });
});

describe('M-Pesa path: whole shillings on the Daraja wire', () => {
  it.each([
    ['100', 1],
    ['10100', 101],
    ['750000', 7500],
    ['1000000000', 10000000],
  ])('sends %s cents as Amount %i', async (amountMinor, wire) => {
    const { run, transport } = await mobileCreate(amountMinor);
    await run;
    const post = transport.calls.find((call) => call.method === 'POST');
    expect(JSON.parse(String(post?.body))).toMatchObject({ Amount: wire });
    expect(post?.body).toContain(`"Amount":${wire},`);
  });
  it.each(['1', '99', '101', '1000000100', '900719925474099300'])(
    'refuses %s cents before any provider call',
    async (amountMinor) => {
      const { run, transport } = await mobileCreate(amountMinor);
      await expect(run).rejects.toThrow('PROVIDER_AMOUNT_INVALID');
      expect(transport.calls).toEqual([]);
    },
  );
});

describe('card callback age limit, in exact milliseconds', () => {
  const now = runtime.now().getTime();
  const at = (offsetMs: number, stamp: number) =>
    new StripePlatformPaymentAdapter(
      { ...runtime, now: () => new Date(now + offsetMs) },
      stripeCustody,
      stripeInitiation,
      new StripeSimulator(),
    ).callback(stripeEvent(), signed(stripeEvent(), stamp));
  const second = now / 1000;
  it.each([
    [0, second - 300],
    [0, second + 300],
  ])('accepts exactly 300 s (offset %i ms)', (offset, stamp) => {
    expect(at(offset, stamp)).toMatchObject({ eventId: 'evt_test1' });
  });
  it.each([
    [1, second - 300],
    [-1, second + 300],
    [0, second - 301],
    [0, second + 301],
  ])('refuses beyond 300 s (offset %i ms)', (offset, stamp) => {
    expect(() => at(offset, stamp)).toThrow('PLATFORM_PAYMENT_UNVERIFIED');
  });
});
