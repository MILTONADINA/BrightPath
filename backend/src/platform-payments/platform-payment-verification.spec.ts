import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { MpesaPlatformCallbackIntake } from './mpesa-platform-callback';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { PlatformPaymentService } from './platform-payment.service';
import { fingerprint } from './platform-payment-helper';
import {
  expected,
  kenya,
  MemoryJournal,
  MemoryMpesaCallbacks,
  mpesaBinding,
  mpesaCallback,
  mpesaCustody,
  mpesaInitiation,
  MpesaSimulator,
  runtime,
  signed,
  stripeCustody,
  stripeEvent,
  stripeInitiation,
  StripeSimulator,
} from './platform-payment.spec-helper';

async function mpesaFixture(bound = true) {
  const journal = new MemoryJournal();
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const store = new MemoryMpesaCallbacks(journal);
  const transport = new MpesaSimulator();
  const adapter = new MpesaPlatformPaymentAdapter(
    runtime,
    mpesaCustody,
    mpesaInitiation,
    transport,
  );
  await ledger.reserve(kenya, 'mpesa', mpesaCustody.shortcode);
  await ledger.claim(kenya);
  await journal.transact(kenya, () => ({
    entries: [
      {
        kind: 'dispatched',
        callbackDigest: fingerprint('correlation-1'),
        actor: 'server',
        at: runtime.now().toISOString(),
      },
    ],
    value: undefined,
  }));
  if (bound) await ledger.bind(kenya, mpesaBinding);
  const service = new PlatformPaymentService(
    runtime,
    [adapter],
    {
      load: () => Promise.resolve(kenya),
      assertOutstanding: () => Promise.resolve(),
    },
    ledger,
    new MpesaPlatformCallbackIntake(runtime, adapter, ledger, store),
  );
  return {
    journal,
    ledger,
    store,
    transport,
    service,
    deliver: (raw = mpesaCallback()) =>
      service.callback(
        'mpesa',
        raw,
        mpesaCustody.callbackSecret,
        'correlation-1',
      ),
    query: (ResultCode: string) => {
      transport.result = {
        CheckoutRequestID: mpesaBinding.providerRef,
        MerchantRequestID: mpesaBinding.merchantRequestId,
        ResponseCode: '0',
        ResultCode,
      };
    },
  };
}

describe('INV-MONEY-271 platform payment verification', () => {
  it('AC1 appends no second fact when an identical contradiction is replayed', async () => {
    const { ledger, journal } = await mpesaFixture();
    const paid = {
      status: 'paid' as const,
      eventId: 'event-1',
      fingerprint: 'body-1',
    };
    const conflicting = { ...paid, fingerprint: 'body-2' };
    await ledger.append(kenya, paid);
    await expect(ledger.append(kenya, conflicting)).rejects.toThrow(
      'PLATFORM_PAYMENT_REPLAY_CONFLICT',
    );
    const first = structuredClone(journal.events);
    await expect(ledger.append(kenya, conflicting)).rejects.toThrow(
      'PLATFORM_PAYMENT_REPLAY_CONFLICT',
    );
    expect(journal.events).toEqual(first);
    expect(first.filter((e) => e.kind === 'contradicted')).toHaveLength(1);
    await expect(
      ledger.append(kenya, { ...paid, fingerprint: 'body-3' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_REPLAY_CONFLICT');
    expect(
      journal.events.filter((e) => e.kind === 'contradicted'),
    ).toHaveLength(2);
  });

  it('AC3 verifies the stored initiation amount only for the reference in its own initiation record', async () => {
    const f = await mpesaFixture();
    const row = await f.service.reconcile(kenya, 'mpesa');
    expect(row).toMatchObject({
      status: 'paid',
      expected: { amountMinor: kenya.amountMinor },
      binding: mpesaBinding,
    });
  });

  it('AC3 holds a reference learned only from a callback until the initiation reply confirms it', async () => {
    const f = await mpesaFixture(false);
    expect((await f.deliver()).status).toBe('indeterminate');
    expect((await f.service.reconcile(kenya, 'mpesa')).status).toBe(
      'indeterminate',
    );
    await f.ledger.bind(kenya, mpesaBinding);
    const confirmed = f.journal.events.length;
    await f.ledger.bind(kenya, mpesaBinding);
    expect(f.journal.events).toHaveLength(confirmed);
    expect((await f.service.reconcile(kenya, 'mpesa')).status).toBe('paid');
  });

  it.each([1037, 2001, 4999])(
    'AC4 holds callback result code %s with a reconciliation record despite a successful query',
    async (code) => {
      const f = await mpesaFixture();
      expect((await f.deliver(mpesaCallback(code))).status).toBe(
        'indeterminate',
      );
      expect(JSON.stringify(f.journal.events)).toContain(
        'unknown_callback_code',
      );
    },
  );

  it('AC4 keeps a provider success after a failure and a review hold as a fact, and stays held', async () => {
    const { ledger, journal } = await mpesaFixture();
    const observe = (
      status: 'failed' | 'paid' | 'indeterminate',
      eventId: string,
      reason?: string,
    ) =>
      ledger.append(kenya, {
        status,
        eventId,
        fingerprint: eventId,
        ...(reason ? { mpesa: { reason } } : {}),
      });
    await observe('failed', 'query:failed');
    await observe('indeterminate', 'review:1', 'callback_query_mismatch');
    await observe('paid', 'query:success');
    await observe('paid', 'query:success');
    // The failure released the attempt, so the late success is quarantined.
    expect((await ledger.get(kenya)).status).toBe('quarantined');
    expect(
      journal.events.flatMap((e) =>
        e.kind === 'observed' && e.observation.eventId === 'query:success'
          ? [[e.observation.status, e.observation.reportedStatus]]
          : [],
      ),
    ).toEqual([['indeterminate', 'paid']]);
  });

  it('AC4 does not drop a held success that reuses the event of a held failure', async () => {
    const { ledger, journal } = await mpesaFixture();
    await ledger.append(kenya, {
      status: 'indeterminate',
      eventId: 'review:1',
      fingerprint: 'r',
      mpesa: { reason: 'callback_query_mismatch' },
    });
    const same = { eventId: 'event-1', fingerprint: 'body-1' };
    await ledger.append(kenya, { ...same, status: 'failed' });
    await ledger.append(kenya, { ...same, status: 'paid' });
    expect(
      journal.events.flatMap((e) =>
        e.kind === 'observed' && e.observation.reportedStatus
          ? [e.observation.reportedStatus]
          : [],
      ),
    ).toEqual(['failed', 'paid']);
    expect((await ledger.get(kenya)).status).toBe('indeterminate');
  });

  it('AC4 lets a later query settle a success callback whose first query was still unclear', async () => {
    const f = await mpesaFixture();
    f.query('4999');
    expect((await f.deliver()).status).toBe('indeterminate');
    f.query('0');
    expect((await f.service.reconcile(kenya, 'mpesa')).status).toBe('paid');
  });

  it.each([
    ['a metadata value that is not a list', { Item: 'x' }],
    ['a metadata entry that is not an object', { Item: [null] }],
    ['an entry without a name', { Item: [{ Value: 1 }] }],
  ])('AC4 holds %s', async (_label, CallbackMetadata) => {
    const f = await mpesaFixture();
    const raw = Buffer.from(
      JSON.stringify({
        Body: {
          stkCallback: {
            CheckoutRequestID: mpesaBinding.providerRef,
            MerchantRequestID: mpesaBinding.merchantRequestId,
            ResultCode: 0,
            CallbackMetadata,
          },
        },
      }),
    );
    expect((await f.deliver(raw)).status).toBe('indeterminate');
    expect(JSON.stringify(f.journal.events)).toContain('malformed_metadata');
  });

  it('AC5 adds nothing for a replayed callback, or a signed Stripe event with no prior initiation', async () => {
    const f = await mpesaFixture();
    await f.deliver();
    const after = structuredClone(f.journal.events);
    await f.deliver();
    expect(f.journal.events).toEqual(after);

    const journal = new MemoryJournal();
    const transport = new StripeSimulator();
    const service = new PlatformPaymentService(
      runtime,
      [
        new StripePlatformPaymentAdapter(
          runtime,
          stripeCustody,
          stripeInitiation,
          transport,
        ),
      ],
      {
        load: () => Promise.resolve(expected),
        assertOutstanding: () => Promise.resolve(),
      },
      new PlatformPaymentJournalLedger(journal, runtime),
    );
    const raw = stripeEvent();
    await expect(service.callback('stripe', raw, signed(raw))).rejects.toThrow(
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
    expect(journal.events).toEqual([]);
    expect(transport.calls).toEqual([]);
  });

  it.each(['practice', 'release'] as const)(
    'AC7 refuses every entry point before any I/O without a key (%s runtime)',
    async (mode) => {
      const host = { ...runtime, mode };
      const transport = new MpesaSimulator();
      const transact = jest.fn();
      const load = jest.fn();
      const ledger = new PlatformPaymentJournalLedger(
        { transact, locate: jest.fn() },
        host,
      );
      const custody = mode === 'release' ? mpesaCustody : null;
      const mpesa = new MpesaPlatformPaymentAdapter(
        host,
        custody,
        mpesaInitiation,
        transport,
      );
      const stripe = new StripePlatformPaymentAdapter(
        host,
        mode === 'release' ? stripeCustody : null,
        stripeInitiation,
        transport,
      );
      const intake = new MpesaPlatformCallbackIntake(host, mpesa, ledger, {
        locate: jest.fn(),
        record: jest.fn(),
      });
      const service = new PlatformPaymentService(
        host,
        [mpesa, stripe],
        { load },
        ledger,
        intake,
      );
      for (const provider of ['mpesa', 'stripe']) {
        await expect(service.collect(kenya, provider)).rejects.toThrow(
          'PROVIDER_NOT_CONFIGURED',
        );
        await expect(service.reconcile(kenya, provider)).rejects.toThrow(
          'PROVIDER_NOT_CONFIGURED',
        );
        await expect(
          service.callback(provider, mpesaCallback(), 'signature'),
        ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
      }
      await expect(
        intake.receive(mpesaCallback(), 'signature'),
      ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
      expect(transport.calls).toEqual([]);
      expect(transact).not.toHaveBeenCalled();
      expect(load).not.toHaveBeenCalled();
    },
  );

  it.each(['tenantId', 'schoolId'] as const)(
    'AC8 refuses a cross-scope request (%s) on reconcile and collect',
    async (field) => {
      const f = await mpesaFixture();
      const other = { ...kenya, [field]: expected.invoiceId };
      const before = structuredClone(f.journal.events);
      await expect(f.service.reconcile(other, 'mpesa')).rejects.toThrow(
        'PLATFORM_PAYMENT_NOT_FOUND',
      );
      await expect(f.service.collect(other, 'mpesa')).rejects.toThrow(
        'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
      );
      expect(f.journal.events).toEqual(before);
      expect(f.transport.calls).toEqual([]);
    },
  );

  const delivery = (CallbackMetadata: unknown, ResultCode = 0) =>
    Buffer.from(
      JSON.stringify({
        Body: {
          stkCallback: {
            CheckoutRequestID: mpesaBinding.providerRef,
            MerchantRequestID: mpesaBinding.merchantRequestId,
            ResultCode,
            CallbackMetadata,
          },
        },
      }),
    );
  const reasons = (journal: MemoryJournal) =>
    journal.events.flatMap((e) =>
      e.kind === 'observed' && e.observation.mpesa?.reason
        ? [e.observation.mpesa.reason]
        : [],
    );

  it.each([
    ['null', null],
    ['an array', []],
    ['a string', 'text'],
  ])('AC9 journals a hold for metadata that is %s', async (_label, value) => {
    const f = await mpesaFixture();
    expect((await f.deliver(delivery(value))).status).toBe('indeterminate');
    expect(reasons(f.journal)).toEqual(['malformed_metadata']);
  });

  it('AC9 treats absent metadata on a success callback as a missing amount', async () => {
    const f = await mpesaFixture();
    await f.deliver(delivery(undefined));
    expect(reasons(f.journal)).toEqual(['missing_callback_amount']);
  });

  it('AC10 appends a newly found reason for an already recorded delivery, once', async () => {
    const f = await mpesaFixture();
    const raw = delivery({
      Item: [
        { Name: 'Amount', Value: 7500 },
        { Name: 'MpesaReceiptNumber', Value: 'receipt-1' },
      ],
    });
    f.query('4999');
    await f.deliver(raw);
    expect(reasons(f.journal)).toEqual([]);
    f.query('1032');
    await f.deliver(raw);
    expect(reasons(f.journal)).toEqual(['callback_query_mismatch']);
    const after = structuredClone(f.journal.events);
    await f.deliver(raw);
    expect(f.journal.events).toEqual(after);
  });

  it.each([
    ['the reference is already stored', true],
    ['the reference is bound by this delivery', false],
  ])(
    'AC11 keeps the callback hold when the provider query fails and %s',
    async (_label, bound) => {
      const f = await mpesaFixture(bound);
      const request = f.transport.request.bind(f.transport);
      let queries = 0;
      jest.spyOn(f.transport, 'request').mockImplementation((input) => {
        // Unbound: the reference check succeeds, the settlement query fails.
        if (input.method === 'POST' && ++queries > (bound ? 0 : 1))
          return Promise.reject(new Error('query timeout'));
        return request(input);
      });
      const raw = delivery({ Item: [{ Name: 'Amount', Value: 1 }] });
      await expect(f.deliver(raw)).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
      expect(reasons(f.journal)).toEqual(['callback_amount_mismatch']);
      expect(await f.ledger.get(kenya)).toMatchObject({
        status: 'indeterminate',
        reconciliationRequired: true,
      });
    },
  );
});
