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
    { load: () => Promise.resolve(kenya) },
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
      { load: () => Promise.resolve(expected) },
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
});
