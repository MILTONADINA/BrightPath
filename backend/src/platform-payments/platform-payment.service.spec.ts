import { PlatformPaymentService } from './platform-payment.service';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { MpesaPlatformCallbackIntake } from './mpesa-platform-callback';
import { fingerprint, PlatformPaymentError } from './platform-payment-helper';
import type {
  PlatformPaymentObservation,
  PlatformPaymentQuotePort,
} from './platform-payment-contract';
import {
  expected,
  kenya,
  MemoryJournal,
  MemoryMpesaCallbacks,
  mpesaCallback,
  mpesaCustody,
  mpesaInitiation,
  MpesaSimulator,
  runtime,
  signed,
  stripeCustody,
  stripeEvent,
  stripeInitiation,
  stripeIntent,
  StripeSimulator,
} from './platform-payment.spec-helper';

function fixture() {
  const journal = new MemoryJournal();
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const transport = new StripeSimulator();
  const provider = new StripePlatformPaymentAdapter(
    runtime,
    stripeCustody,
    stripeInitiation,
    transport,
  );
  const quotes: PlatformPaymentQuotePort = {
    load: jest.fn().mockResolvedValue(expected),
    assertOutstanding: jest.fn(),
  };
  return {
    journal,
    ledger,
    transport,
    provider,
    quotes,
    service: new PlatformPaymentService(runtime, [provider], quotes, ledger),
  };
}
const observation: PlatformPaymentObservation = {
  eventId: 'evt-1',
  fingerprint: 'body-1',
  status: 'paid',
};
beforeEach(() => jest.clearAllMocks());
afterEach(() => jest.restoreAllMocks());

describe('one platform collection interface', () => {
  it('collects once concurrently and verifies callback with a fresh provider read', async () => {
    const { service, ledger, journal, transport } = fixture();
    await Promise.all([
      service.collect(expected, 'stripe'),
      service.collect(expected, 'stripe'),
    ]);
    expect(stripeInitiation.initiate).toHaveBeenCalledTimes(1);
    expect((await ledger.get(expected)).status).toBe('pending');
    const raw = stripeEvent();
    await expect(
      service.callback('stripe', raw, signed(raw)),
    ).resolves.toMatchObject({ status: 'paid' });
    await expect(
      service.callback('stripe', raw, signed(raw)),
    ).resolves.toMatchObject({ status: 'paid' });
    expect(journal.events.filter((e) => e.kind === 'observed')).toHaveLength(1);
    expect(
      transport.calls.filter((c) => c.url.includes('/payment_intents/')),
    ).toHaveLength(2);
    expect(
      journal.events.every((e) => e.at === runtime.now().toISOString()),
    ).toBe(true);
  });
  it('uses current state rather than a late/out-of-order failure callback', async () => {
    const { service } = fixture();
    await service.collect(expected, 'stripe');
    const stale = stripeEvent('payment_intent.payment_failed');
    await expect(
      service.callback('stripe', stale, signed(stale)),
    ).resolves.toMatchObject({ status: 'paid' });
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      status: 'paid',
    });
  });
  it('keeps response-loss indeterminate and never blindly reissues initiation', async () => {
    const { service, ledger, journal, provider } = fixture();
    jest
      .spyOn(provider, 'create')
      .mockRejectedValue(new Error('response loss'));
    await expect(service.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    expect((await ledger.get(expected)).status).toBe('indeterminate');
    await expect(service.collect(expected, 'stripe')).resolves.toMatchObject({
      status: 'indeterminate',
    });
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      status: 'indeterminate',
    });
    expect(provider.create).toHaveBeenCalledTimes(1);
    expect(journal.events.at(-1)).toMatchObject({
      actor: 'server',
      kind: 'observed',
    });
  });
  it('does not reinitiate a bound payment and never treats a redirect as evidence', async () => {
    const { service, transport } = fixture();
    await service.collect(expected, 'stripe');
    await service.collect(expected, 'stripe');
    expect(stripeInitiation.initiate).toHaveBeenCalledTimes(1);
    expect(
      transport.calls.filter((c) => c.url.includes('/payment_intents/')),
    ).toEqual([]);
  });
  it.each(['tenantId', 'schoolId', 'paymentId'] as const)(
    'rejects swapped %s from the quote port before reserving',
    async (field) => {
      const { service, quotes, journal } = fixture();
      const load = jest.mocked(quotes.load);
      load.mockResolvedValue({
        ...expected,
        [field]: '99999999-9999-4999-8999-999999999999',
      });
      await expect(service.collect(expected, 'stripe')).rejects.toThrow(
        'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
      );
      expect(journal.events).toEqual([]);
      expect(stripeInitiation.initiate).not.toHaveBeenCalled();
    },
  );
  it('denies wrong provider, absent provider and ambiguous registrations before effects', async () => {
    const { service, journal, provider, quotes, ledger } = fixture();
    jest.mocked(quotes.load).mockResolvedValue(kenya);
    await expect(service.collect(kenya, 'stripe')).rejects.toThrow(
      'PLATFORM_PAYMENT_PROVIDER_MISMATCH',
    );
    await expect(service.collect(expected, 'unknown')).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    const duplicate = new PlatformPaymentService(
      runtime,
      [provider, provider],
      quotes,
      ledger,
    );
    await expect(duplicate.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    expect(journal.events).toEqual([]);
  });
  it.each(['collect', 'callback', 'reconcile'] as const)(
    'release runtime refuses %s even when adapters are present',
    async (entry) => {
      const { provider, quotes, ledger, journal } = fixture();
      const service = new PlatformPaymentService(
        { ...runtime, mode: 'release' },
        [provider],
        quotes,
        ledger,
      );
      const run = () =>
        entry === 'collect'
          ? service.collect(expected, 'stripe')
          : entry === 'callback'
            ? service.callback('stripe', stripeEvent(), signed(stripeEvent()))
            : service.reconcile(expected, 'stripe');
      await expect(run()).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
      expect(journal.events).toEqual([]);
    },
  );
  it('refuses a stored merchant/provider mismatch and a swapped callback reference', async () => {
    const { service, ledger, journal } = fixture();
    await service.collect(expected, 'stripe');
    const other = Buffer.from(
      JSON.stringify({
        id: 'evt-other',
        type: 'payment_intent.succeeded',
        livemode: false,
        data: { object: { id: 'pi_other' } },
      }),
    );
    await expect(
      service.callback('stripe', other, signed(other)),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    const row = await ledger.get(expected);
    jest
      .spyOn(ledger, 'get')
      .mockResolvedValue({ ...row, merchant: 'acct_other' });
    await expect(service.reconcile(expected, 'stripe')).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
    expect(journal.events.filter((e) => e.kind === 'observed')).toEqual([]);
  });
  it('an unsigned callback amount never determines paid: a mismatch is held', async () => {
    const { journal, ledger, quotes } = fixture();
    jest.mocked(quotes.load).mockResolvedValue(kenya);
    const transport = new MpesaSimulator();
    const provider = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      mpesaInitiation,
      transport,
    );
    const service = new PlatformPaymentService(
      runtime,
      [provider],
      quotes,
      ledger,
      new MpesaPlatformCallbackIntake(
        runtime,
        provider,
        ledger,
        new MemoryMpesaCallbacks(journal),
      ),
    );
    await service.collect(kenya, 'mpesa', '0711111111');
    journal.events.push({
      kind: 'dispatched',
      actor: 'server',
      at: runtime.now().toISOString(),
      callbackDigest: fingerprint('callback-1'),
    });
    await expect(
      service.callback(
        'mpesa',
        mpesaCallback(0, 1),
        mpesaCustody.callbackSecret,
        'callback-1',
      ),
    ).resolves.toMatchObject({ status: 'indeterminate' });
    expect(journal.events.filter((e) => e.kind === 'observed')).toHaveLength(2);
    await expect(
      service.callback(
        'mpesa',
        mpesaCallback(0, 2),
        mpesaCustody.callbackSecret,
        'callback-1',
      ),
    ).resolves.toMatchObject({ status: 'indeterminate' });
    expect(journal.events.filter((e) => e.kind === 'observed')).toHaveLength(3);
    expect(
      journal.events.filter((e) => e.kind === 'contradicted'),
    ).toHaveLength(0);
  });
  it('does not acknowledge a callback when the durable writer fails; replay is safe', async () => {
    const { service, ledger } = fixture();
    await service.collect(expected, 'stripe');
    jest
      .spyOn(ledger, 'append')
      .mockRejectedValueOnce(new Error('durability lost'));
    const raw = stripeEvent();
    await expect(service.callback('stripe', raw, signed(raw))).rejects.toThrow(
      'durability lost',
    );
    await expect(
      service.callback('stripe', raw, signed(raw)),
    ).resolves.toMatchObject({ status: 'paid' });
  });
  it('holds a part capture of 9999 on 10000 with a reconciliation record, for good', async () => {
    const { service, transport, journal } = fixture();
    await service.collect(expected, 'stripe');
    transport.intent = { ...stripeIntent(), amount_received: 9999 };
    const raw = stripeEvent();
    await expect(
      service.callback('stripe', raw, signed(raw)),
    ).resolves.toMatchObject({
      status: 'indeterminate',
      reconciliationRequired: true,
    });
    const recorded = journal.events.filter((e) => e.kind === 'observed');
    expect(recorded).toHaveLength(1);
    expect(recorded[0]).toMatchObject({
      observation: { status: 'indeterminate', mismatch: 'amount_mismatch' },
    });
    await service.callback('stripe', raw, signed(raw));
    expect(journal.events.filter((e) => e.kind === 'observed')).toHaveLength(1);
    transport.intent = stripeIntent();
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      status: 'indeterminate',
    });
    expect(journal.events.at(-1)).toMatchObject({
      observation: { status: 'indeterminate', reportedStatus: 'paid' },
    });
  });
  it('a mistyped phone consumes nothing; the corrected request prompts once', async () => {
    const { journal, ledger, quotes } = fixture();
    jest.mocked(quotes.load).mockResolvedValue(kenya);
    const provider = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      mpesaInitiation,
      new MpesaSimulator(),
    );
    const service = new PlatformPaymentService(
      runtime,
      [provider],
      quotes,
      ledger,
    );
    await expect(service.collect(kenya, 'mpesa', '0711')).rejects.toThrow(
      'PLATFORM_PAYMENT_PHONE_INVALID',
    );
    expect(journal.events.map((e) => e.kind)).toEqual(['reserved']);
    expect(mpesaInitiation.initiate).not.toHaveBeenCalled();
    await service.collect(kenya, 'mpesa', '0711111111');
    await service.collect(kenya, 'mpesa', '0711111111');
    expect(mpesaInitiation.initiate).toHaveBeenCalledTimes(1);
  });
  it('an unreadable merchant account consumes nothing before a card intent', async () => {
    const { service, transport, journal } = fixture();
    transport.fail = true;
    await expect(service.collect(expected, 'stripe')).rejects.toThrow(
      'PROVIDER_OUTCOME_UNKNOWN',
    );
    expect(journal.events.map((e) => e.kind)).toEqual(['reserved']);
    transport.fail = false;
    await service.collect(expected, 'stripe');
    expect(stripeInitiation.initiate).toHaveBeenCalledTimes(1);
  });
  it('answers a reference bound elsewhere with its code and holds the payment', async () => {
    const { service, ledger } = fixture();
    jest
      .spyOn(ledger, 'bind')
      .mockRejectedValue(
        new PlatformPaymentError('PLATFORM_PAYMENT_REFERENCE_IN_USE'),
      );
    await expect(service.collect(expected, 'stripe')).rejects.toMatchObject({
      code: 'PLATFORM_PAYMENT_REFERENCE_IN_USE',
    });
    expect(stripeInitiation.initiate).toHaveBeenCalledTimes(1);
    expect((await ledger.get(expected)).status).toBe('indeterminate');
  });
  it('cannot downgrade captured money when a later query says pending', async () => {
    const { service, transport } = fixture();
    await service.collect(expected, 'stripe');
    await service.reconcile(expected, 'stripe');
    transport.intent = { ...stripeIntent(), status: 'processing' };
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      status: 'paid',
    });
  });
});

describe('append-only journal ledger domain semantics (not database proof)', () => {
  it('same terms converge, changed terms or merchant do not rewrite history', async () => {
    const { ledger, journal } = fixture();
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await ledger.reserve(
      {
        amountMinor: expected.amountMinor,
        currency: expected.currency,
        country: expected.country,
        quoteId: expected.quoteId,
        invoiceId: expected.invoiceId,
        schoolId: expected.schoolId,
        tenantId: expected.tenantId,
        paymentId: expected.paymentId,
      },
      'stripe',
      stripeCustody.merchant,
    );
    expect(journal.events).toHaveLength(1);
    await expect(
      ledger.reserve(
        { ...expected, quoteId: 'other' },
        'stripe',
        stripeCustody.merchant,
      ),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(ledger.reserve(expected, 'stripe', 'other')).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
    await expect(
      ledger.reserve(expected, 'mpesa', stripeCustody.merchant),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    expect(journal.events).toHaveLength(1);
  });
  it('cannot read absent reservations or append paid before a binding', async () => {
    const { ledger } = fixture();
    await expect(ledger.get(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await expect(
      ledger.bind(expected, { providerRef: 'pi_test1', merchantRequestId: '' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(ledger.append(expected, observation)).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
  });
  it('one persistent claim, exact binding replay and no reference reassignment', async () => {
    const { ledger, journal } = fixture();
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    expect(await ledger.claim(expected)).toBe(true);
    expect(await ledger.claim(expected)).toBe(false);
    await expect(
      ledger.bind(expected, { providerRef: '', merchantRequestId: '' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    const binding = { providerRef: 'pi_test1', merchantRequestId: '' };
    await ledger.bind(expected, binding);
    await ledger.bind(expected, binding);
    await expect(
      ledger.bind(expected, { ...binding, providerRef: 'pi_other' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(
      ledger.bind(expected, { ...binding, merchantRequestId: 'other' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    expect(journal.events.filter((e) => e.kind === 'bound')).toHaveLength(1);
  });
  it('deduplicates exact events and refuses same event with changed bytes', async () => {
    const { service, ledger, journal } = fixture();
    await service.collect(expected, 'stripe');
    await ledger.append(expected, observation);
    await ledger.append(expected, observation);
    await expect(
      ledger.append(expected, { ...observation, fingerprint: 'other' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_REPLAY_CONFLICT');
    expect(journal.events.filter((e) => e.kind === 'observed')).toHaveLength(1);
    expect(
      journal.events.filter((e) => e.kind === 'contradicted'),
    ).toHaveLength(1);
    expect((await ledger.get(expected)).status).toBe('quarantined');
  });
  it('can resolve a previously indeterminate delivery with the same authenticated bytes', async () => {
    const { service, ledger } = fixture();
    await service.collect(expected, 'stripe');
    await ledger.append(expected, { ...observation, status: 'indeterminate' });
    await ledger.append(expected, observation);
    expect((await ledger.get(expected)).status).toBe('paid');
  });
  it('quarantines late capture after a terminal failure and preserves the history', async () => {
    const { service, ledger, journal } = fixture();
    await service.collect(expected, 'stripe');
    await ledger.append(expected, { ...observation, status: 'failed' });
    await ledger.append(expected, {
      ...observation,
      eventId: 'evt-pending',
      status: 'pending',
    });
    expect((await ledger.get(expected)).status).toBe('failed');
    await ledger.append(expected, { ...observation, eventId: 'evt-late' });
    await ledger.append(expected, {
      ...observation,
      eventId: 'evt-later',
      status: 'failed',
    });
    expect((await ledger.get(expected)).status).toBe('quarantined');
    expect(journal.events.filter((e) => e.kind === 'observed')).toHaveLength(4);
  });
  it.each(['tenantId', 'schoolId', 'paymentId'] as const)(
    'enforces %s even when a faulty storage port returns foreign history',
    async (field) => {
      const { service, journal, ledger } = fixture();
      await service.collect(expected, 'stripe');
      const events = structuredClone(journal.events);
      jest
        .spyOn(journal, 'transact')
        .mockImplementation((_scope, change) =>
          Promise.resolve().then(() => change(events).value),
        );
      await expect(
        ledger.get({ ...expected, [field]: 'other' }),
      ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    },
  );
  it('rejects foreign or unbound control-plane callback matches', async () => {
    const { ledger, journal } = fixture();
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    const hint = {
      evidence: 'signed_callback' as const,
      providerRef: 'pi_test1',
      merchantRequestId: '',
      eventId: 'evt1',
      fingerprint: 'body1',
    };
    await expect(
      ledger.locate('stripe', stripeCustody.merchant, hint),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await ledger.claim(expected);
    await ledger.bind(expected, {
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    await expect(
      ledger.locate('stripe', stripeCustody.merchant, {
        ...hint,
        merchantRequestId: 'other',
      }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    jest.spyOn(journal, 'locate').mockResolvedValue(expected);
    await expect(
      ledger.locate('mpesa', stripeCustody.merchant, hint),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
    await expect(ledger.locate('stripe', 'other', hint)).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
  });
  it('returns copies rather than references that can rewrite the ledger', async () => {
    const { ledger } = fixture();
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    const row = await ledger.get(expected);
    row.expected.amountMinor = '1';
    expect((await ledger.get(expected)).expected.amountMinor).toBe(
      expected.amountMinor,
    );
  });
});
