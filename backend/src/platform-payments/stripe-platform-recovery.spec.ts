import { StripeSandboxSubscriptionInitiation } from './stripe-sandbox-subscription';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { PlatformPaymentService } from './platform-payment.service';
import { PlatformPaymentHttpTransport } from './platform-payment-transport';
import {
  expected,
  MemoryJournal,
  runtime,
  stripeCustody,
  stripeIntent,
  stripeEvent,
  signed,
  replaceStripeClient,
} from './platform-payment.spec-helper';

function fixture() {
  const journal = new MemoryJournal();
  const quotes = {
    load: jest.fn().mockResolvedValue(expected),
    assertOutstanding: jest.fn(),
  };
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const clock = { ...runtime };
  let creates = 0,
    posts = 0,
    lose = true;
  const requests: { body: unknown; idem: string | null }[] = [];
  let cached: string | undefined;
  const provider = (url: string | URL | Request, init?: RequestInit) => {
    if (String(url).endsWith('/account'))
      return Promise.resolve(
        new Response(JSON.stringify({ id: stripeCustody.merchant })),
      );
    if (init?.method === 'POST') {
      posts++;
      const headers = new Headers(init.headers);
      requests.push({ body: init.body, idem: headers.get('Idempotency-Key') });
      const bytes = JSON.stringify(requests.at(-1));
      if (!cached) {
        cached = bytes;
        creates++;
      }
      if (cached !== bytes)
        return Promise.resolve(new Response('{}', { status: 409 }));
      if (lose) {
        lose = false;
        return Promise.reject(new Error('create reply lost'));
      }
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({ ...stripeIntent(), client_secret: 'test-secret-1' }),
      ),
    );
  };
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation((url, init) => provider(url, init));
  const transport = new PlatformPaymentHttpTransport();
  replaceStripeClient(transport);
  const initiation = new StripeSandboxSubscriptionInitiation(
    clock,
    stripeCustody,
    ['pk', 'test', 'fixture'].join('_'),
    quotes,
    journal,
    transport,
  );
  const adapter = new StripePlatformPaymentAdapter(
    clock,
    stripeCustody,
    initiation,
    transport,
  );
  const service = new PlatformPaymentService(clock, [adapter], quotes, ledger);
  return {
    journal,
    ledger,
    quotes,
    clock,
    initiation,
    adapter,
    service,
    requests,
    creates: () => creates,
    posts: () => posts,
  };
}
describe('R5 Stripe same-key lost initiation reply recovery', () => {
  it('recovers the lost create reply with identical bytes/key across concurrent retries and restart, and the authenticated retrieve then verifies it', async () => {
    const f = fixture();
    await expect(f.service.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    expect((await f.ledger.get(expected)).binding).toBeNull();
    await Promise.all([
      f.service.reconcile(expected, 'stripe'),
      f.service.reconcile(expected, 'stripe'),
    ]);
    expect(f.requests.length).toBeGreaterThan(1);
    expect(
      f.requests.every(
        (r) => JSON.stringify(r) === JSON.stringify(f.requests[0]),
      ),
    ).toBe(true);
    expect(f.requests[0].idem).toBe(expected.paymentId);
    expect(f.creates()).toBe(1);
    expect(await f.ledger.get(expected)).toMatchObject({
      binding: { providerRef: 'pi_test1' },
      status: 'indeterminate',
    });
    const restarted = new PlatformPaymentService(
      runtime,
      [f.adapter],
      f.quotes,
      new PlatformPaymentJournalLedger(f.journal, runtime),
    );
    expect((await restarted.reconcile(expected, 'stripe')).status).toBe('paid');
    expect(f.creates()).toBe(1);
    const bytes = stripeEvent();
    await expect(
      restarted.callback('stripe', bytes, 'invalid'),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    expect(
      (await restarted.callback('stripe', bytes, signed(bytes))).status,
    ).toBe('paid');
    expect(f.journal.events.filter((e) => e.kind === 'bound')).toHaveLength(1);
    expect(JSON.stringify(f.journal.events)).not.toContain('test-secret-1');
  });
  it('AC2 reads journal records back in jsonb key order, not insertion order', async () => {
    const f = fixture();
    await f.ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    const { expected: journalled } = await f.ledger.get(expected);
    expect(journalled).toEqual(expected);
    expect(Object.keys(journalled)).toEqual([
      'country',
      'quoteId',
      'currency',
      'schoolId',
      'tenantId',
      'invoiceId',
      'paymentId',
      'amountMinor',
    ]);
  });
  it('leaves the attempt open when the initiation port cannot repeat a create', async () => {
    const f = fixture();
    await expect(f.service.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    const withoutRecovery = new StripePlatformPaymentAdapter(
      f.clock,
      stripeCustody,
      { assertSandbox: () => true, initiate: jest.fn() },
      { request: jest.fn() },
    );
    const service = new PlatformPaymentService(
      f.clock,
      [withoutRecovery],
      f.quotes,
      f.ledger,
    );
    expect((await service.reconcile(expected, 'stripe')).binding).toBeNull();
    const unbound = new StripePlatformPaymentAdapter(
      f.clock,
      stripeCustody,
      { assertSandbox: () => false, initiate: jest.fn() },
      { request: jest.fn() },
    );
    await expect(unbound.recover(expected)).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    expect(f.posts()).toBe(1);
  });
  it('never retries create after the documented idempotency retention window expires', async () => {
    const f = fixture();
    await expect(f.service.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    f.clock.now = () => new Date('2026-12-23T09:00:00Z');
    await expect(f.service.reconcile(expected, 'stripe')).rejects.toThrow(
      'PLATFORM_PAYMENT_OPERATOR_ACTION_REQUIRED',
    );
    expect(f.posts()).toBe(1);
    expect((await f.ledger.get(expected)).binding).toBeNull();
  });

  it('refuses recovery without sandbox custody, with changed terms, and reuses a bound reference', async () => {
    const f = fixture();
    await expect(f.service.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    f.quotes.load.mockResolvedValueOnce({ ...expected, amountMinor: '10001' });
    await expect(f.initiation.recover(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
    f.clock.mode = 'release';
    await expect(f.initiation.recover(expected)).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    f.clock.mode = 'practice';
    expect(f.posts()).toBe(1);
    await f.service.reconcile(expected, 'stripe');
    expect(await f.initiation.recover(expected)).toEqual({
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    expect(f.posts()).toBe(2);
  });

  it('never repeats a create for an intent that has no recorded dispatch', async () => {
    const f = fixture();
    await f.ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await f.ledger.claim(expected);
    // A claim this young may belong to a request still on its way to send.
    await expect(
      f.service.reconcile(expected, 'stripe'),
    ).resolves.toMatchObject({ status: 'pending', binding: null });
    expect((await f.ledger.get(expected)).released).toBeUndefined();
    f.clock.now = () => new Date(runtime.now().getTime() + 60_000);
    await expect(
      f.service.reconcile(expected, 'stripe'),
    ).resolves.toMatchObject({ released: 'never_dispatched', binding: null });
    expect(f.posts()).toBe(0);
  });
});
