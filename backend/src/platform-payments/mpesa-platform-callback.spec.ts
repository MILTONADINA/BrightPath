import { MpesaPlatformCallbackIntake } from './mpesa-platform-callback';
import { PostgresMpesaCallbackStore } from './mpesa-platform-callback-postgres';
import { MpesaSandboxSubscriptionInitiation } from './mpesa-sandbox-subscription';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { PlatformPaymentJournalLedger } from './platform-payment-ledger';
import { PlatformPaymentService } from './platform-payment.service';
import { PlatformPaymentHttpTransport } from './platform-payment-transport';
import { fingerprint } from './platform-payment-helper';
import {
  kenya,
  MemoryJournal,
  MemoryMpesaCallbacks,
  mpesaBinding,
  mpesaCallback,
  mpesaCustody,
  runtime,
} from './platform-payment.spec-helper';

function fixture(loseReply = true) {
  const journal = new MemoryJournal();
  const store = new MemoryMpesaCallbacks(journal);
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const quotes = {
    load: jest.fn().mockResolvedValue(kenya),
    assertOutstanding: jest.fn(),
  };
  let callbackUrl = '',
    creates = 0;
  let reply: unknown = {
    ...mpesaBinding,
    CheckoutRequestID: 'checkout-1',
    MerchantRequestID: 'merchant-1',
    ResponseCode: '0',
    ResultCode: '0',
  };
  let duringCreate: (() => Promise<void>) | undefined;
  const wires: { url: string; body: unknown }[] = [];
  const provider = async (url: string | URL | Request, init?: RequestInit) => {
    const path = String(url);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : null;
    wires.push({ url: path, body });
    if (path.includes('/processrequest')) {
      creates++;
      callbackUrl = body.CallBackURL;
      if (duringCreate) await duringCreate();
      if (loseReply) throw new Error('initiation reply lost');
      return new Response(
        JSON.stringify({
          ResponseCode: '0',
          CheckoutRequestID: 'checkout-1',
          MerchantRequestID: 'merchant-1',
          CustomerMessage: 'Pending',
        }),
      );
    }
    return new Response(
      JSON.stringify(
        path.includes('/oauth/') ? { access_token: 'test-token-1' } : reply,
      ),
    );
  };
  // One provider answers both the status query and the subscription helper.
  jest.spyOn(globalThis, 'fetch').mockImplementation(provider);
  const transport = new PlatformPaymentHttpTransport();
  const initiation = new MpesaSandboxSubscriptionInitiation(
    runtime,
    mpesaCustody,
    quotes,
    journal,
  );
  const adapter = new MpesaPlatformPaymentAdapter(
    runtime,
    mpesaCustody,
    initiation,
    transport,
  );
  const intake = new MpesaPlatformCallbackIntake(
    runtime,
    adapter,
    ledger,
    store,
  );
  const service = new PlatformPaymentService(
    runtime,
    [adapter],
    quotes,
    ledger,
    intake,
  );
  return {
    journal,
    store,
    ledger,
    adapter,
    intake,
    service,
    wires,
    quotes,
    correlation: () => new URL(callbackUrl).searchParams.get('correlation')!,
    creates: () => creates,
    setReply: (value: unknown) => {
      reply = value;
    },
    interleave: (fn: () => Promise<void>) => {
      duringCreate = fn;
    },
    deliver(raw = mpesaCallback()) {
      return service.callback(
        'mpesa',
        raw,
        mpesaCustody.callbackSecret,
        this.correlation(),
      );
    },
  };
}

describe('M-Pesa durable correlated callback intake and reference recovery', () => {
  it('projects all ledger bindings to reference fields, never unsigned event metadata', async () => {
    const journal = new MemoryJournal();
    const ledger = new PlatformPaymentJournalLedger(journal, runtime);
    await ledger.reserve(kenya, 'mpesa', mpesaCustody.shortcode);
    await ledger.claim(kenya);
    const hint = {
      ...mpesaBinding,
      eventId: 'unsigned-event',
      fingerprint: 'unsigned-body',
    };
    await ledger.bind(kenya, hint);
    expect((await ledger.get(kenya)).binding).toEqual(mpesaBinding);
    expect(JSON.stringify(journal.events)).not.toContain('unsigned-event');
  });

  it('converges interleaved duplicate recoveries on one binding and observation', async () => {
    const f = fixture();
    await expect(
      f.service.collect(kenya, 'mpesa', '0711111111'),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    await Promise.all([f.deliver(), f.deliver(), f.deliver()]);
    expect(f.journal.events.filter((e) => e.kind === 'bound')).toHaveLength(1);
    expect(f.journal.events.filter((e) => e.kind === 'observed')).toHaveLength(
      2,
    );
    expect((await f.ledger.get(kenya)).binding).toEqual(mpesaBinding);
    expect(f.creates()).toBe(1);
  });

  it('recovers a lost initiation reference through authenticated query, duplicates and restart without another prompt or invented paid evidence', async () => {
    const f = fixture();
    await expect(
      f.service.collect(kenya, 'mpesa', '0711111111'),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    expect((await f.ledger.get(kenya)).binding).toBeNull();
    const dispatch = f.journal.events.find((e) => e.kind === 'dispatched');
    expect(dispatch).toMatchObject({
      callbackDigest: fingerprint(f.correlation()),
    });
    expect(JSON.stringify(f.journal.events)).not.toContain(f.correlation());
    const request = f.wires.find((call) =>
      call.url.includes('/processrequest'),
    )!;
    expect(request.body).toMatchObject({
      Amount: 7500,
      BusinessShortCode: mpesaCustody.shortcode,
    });
    const readback = await f.deliver();
    expect(readback).toMatchObject({
      binding: mpesaBinding,
      status: 'indeterminate',
    });
    const restarted = new MpesaPlatformCallbackIntake(
      runtime,
      f.adapter,
      new PlatformPaymentJournalLedger(f.journal, runtime),
      f.store,
    );
    await expect(
      restarted.receive(
        mpesaCallback(),
        mpesaCustody.callbackSecret,
        f.correlation(),
      ),
    ).resolves.toMatchObject(readback);
    await f.service.collect(kenya, 'mpesa', '0711111111');
    expect(f.creates()).toBe(1);
    expect(f.journal.events.filter((e) => e.kind === 'bound')).toHaveLength(1);
    expect(f.journal.events.filter((e) => e.kind === 'observed')).toHaveLength(
      2,
    );
    expect(f.store.receipts.map((r) => r.disposition)).toEqual([
      'received',
      'accepted',
      'received',
      'accepted',
    ]);
    expect(
      f.wires
        .filter((call) => call.url.includes('stkpushquery'))
        .every((call) => JSON.stringify(call.body).includes('checkout-1')),
    ).toBe(true);
  });

  it.each([
    Buffer.from('{'),
    Buffer.from(
      JSON.stringify({
        Body: {
          stkCallback: { MerchantRequestID: 'merchant-1', ResultCode: 0 },
        },
      }),
    ),
    Buffer.from(
      JSON.stringify({
        Body: {
          stkCallback: {
            CheckoutRequestID: 'checkout/invalid',
            MerchantRequestID: 'merchant-1',
            ResultCode: 0,
          },
        },
      }),
    ),
    Buffer.from(
      JSON.stringify({
        Body: {
          stkCallback: { CheckoutRequestID: 'checkout-1', ResultCode: 0 },
        },
      }),
    ),
  ])(
    'records malformed or dropped references without a provider query or journal effect',
    async (raw) => {
      const f = fixture(false);
      await f.service.collect(kenya, 'mpesa', '0711111111');
      const before = structuredClone(f.journal.events),
        calls = f.wires.length;
      await expect(f.deliver(raw)).rejects.toThrow(
        'PLATFORM_PAYMENT_UNVERIFIED',
      );
      expect(f.store.receipts.at(-1)?.disposition).toBe('malformed_reference');
      expect(f.journal.events).toEqual(before);
      expect(f.wires).toHaveLength(calls);
    },
  );

  it.each(['providerRef', 'merchantRequestId'] as const)(
    'records contradictory %s, including late duplicates, without applying or disputing unsigned hints',
    async (field) => {
      const f = fixture(false);
      await f.service.collect(kenya, 'mpesa', '0711111111');
      await f.deliver();
      const binding = { ...mpesaBinding, [field]: 'other-reference' };
      const raw = Buffer.from(
        JSON.stringify({
          Body: {
            stkCallback: {
              CheckoutRequestID: binding.providerRef,
              MerchantRequestID: binding.merchantRequestId,
              ResultCode: 0,
            },
          },
        }),
      );
      const before = structuredClone(f.journal.events),
        calls = f.wires.length;
      for (const bytes of [raw, raw])
        await expect(f.deliver(bytes)).rejects.toThrow(
          'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
        );
      expect(
        f.store.receipts.filter(
          (r) => r.disposition === 'contradictory_reference',
        ),
      ).toHaveLength(2);
      expect(f.journal.events).toEqual(before);
      expect((await f.ledger.get(kenya)).status).toBe('paid');
      expect(f.wires).toHaveLength(calls);
    },
  );

  it('recovers a callback arriving before the initiation response and keeps late/out-of-order callbacks monotonic', async () => {
    const f = fixture(false);
    f.interleave(async () => {
      expect((await f.deliver()).status).toBe('indeterminate');
    });
    await f.service.collect(kenya, 'mpesa', '0711111111');
    expect((await f.service.reconcile(kenya, 'mpesa')).status).toBe('paid');
    f.setReply({
      CheckoutRequestID: 'checkout-1',
      MerchantRequestID: 'merchant-1',
      ResponseCode: '0',
      ResultCode: '1032',
    });
    expect((await f.deliver(mpesaCallback(1032))).status).toBe('paid');
    expect((await f.deliver(mpesaCallback())).status).toBe('paid');
    expect(f.creates()).toBe(1);
    expect(f.journal.events.filter((e) => e.kind === 'bound')).toHaveLength(1);
  });

  it('quarantines independent paid evidence after a recorded terminal failure', async () => {
    const f = fixture(false);
    await f.service.collect(kenya, 'mpesa', '0711111111');
    await f.ledger.append(kenya, {
      status: 'failed',
      eventId: 'failure-1',
      fingerprint: 'failure-1',
    });
    expect((await f.deliver()).status).toBe('quarantined');
  });

  it.each([undefined, 'wrong-correlation'])(
    'records an uncorrelated delivery without trusting caller scope or a bare reference',
    async (correlation) => {
      const f = fixture();
      await expect(
        f.service.collect(kenya, 'mpesa', '0711111111'),
      ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
      const before = structuredClone(f.journal.events);
      await expect(
        f.service.callback(
          'mpesa',
          mpesaCallback(),
          mpesaCustody.callbackSecret,
          correlation,
        ),
      ).rejects.toThrow('PLATFORM_PAYMENT_CALLBACK_UNCORRELATED');
      expect(f.store.receipts.at(-1)).toMatchObject({
        scope: null,
        disposition: 'uncorrelated',
      });
      expect(f.journal.events).toEqual(before);
    },
  );

  it('does not bind a reference that the authoritative query contradicts; a later valid delivery recovers', async () => {
    const f = fixture();
    await expect(
      f.service.collect(kenya, 'mpesa', '0711111111'),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    f.setReply({
      CheckoutRequestID: 'other',
      MerchantRequestID: 'merchant-1',
      ResponseCode: '0',
    });
    await expect(f.deliver()).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    expect((await f.ledger.get(kenya)).binding).toBeNull();
    expect(f.store.receipts.at(-1)?.disposition).toBe('reference_unverified');
    f.setReply({
      CheckoutRequestID: 'checkout-1',
      MerchantRequestID: 'merchant-1',
      ResponseCode: '0',
      ResultCode: '0',
    });
    expect((await f.deliver()).binding).toEqual(mpesaBinding);
  });

  it('retries safely after a committed binding acknowledgement or receipt write is lost', async () => {
    const f = fixture();
    await expect(
      f.service.collect(kenya, 'mpesa', '0711111111'),
    ).rejects.toThrow('PROVIDER_OUTCOME_UNKNOWN');
    const bind = f.ledger.bind.bind(f.ledger);
    jest
      .spyOn(f.ledger, 'bind')
      .mockImplementationOnce(async (scope, binding, source) => {
        await bind(scope, binding, source);
        throw new Error('binding acknowledgement lost');
      });
    await expect(f.deliver()).rejects.toThrow('binding acknowledgement lost');
    expect((await f.ledger.get(kenya)).binding).toEqual(mpesaBinding);
    jest
      .spyOn(f.store, 'record')
      .mockRejectedValueOnce(new Error('receipt unavailable'));
    const before = structuredClone(f.journal.events);
    await expect(f.deliver()).rejects.toThrow('receipt unavailable');
    expect(f.journal.events).toEqual(before);
    expect((await f.deliver()).status).toBe('indeterminate');
    expect(f.creates()).toBe(1);
  });

  it('refuses missing durable intake, unsafe sizes, missing authentication and a faulty scope resolver before money effects', async () => {
    const f = fixture(false);
    await f.service.collect(kenya, 'mpesa', '0711111111');
    await expect(
      new MpesaPlatformCallbackIntake(
        { ...runtime, mode: 'release' },
        f.adapter,
        f.ledger,
        f.store,
      ).receive(mpesaCallback(), mpesaCustody.callbackSecret, f.correlation()),
    ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
    await expect(
      new PlatformPaymentService(
        runtime,
        [f.adapter],
        f.quotes,
        f.ledger,
      ).callback('mpesa', mpesaCallback(), mpesaCustody.callbackSecret),
    ).rejects.toThrow('PROVIDER_NOT_CONFIGURED');
    await expect(f.intake.receive(mpesaCallback())).rejects.toThrow(
      'PLATFORM_PAYMENT_UNVERIFIED',
    );
    await expect(
      f.intake.receive(Buffer.alloc(65537), mpesaCustody.callbackSecret),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    await expect(
      f.intake.receive(
        mpesaCallback(),
        mpesaCustody.callbackSecret,
        'c'.repeat(257),
      ),
    ).rejects.toThrow('PLATFORM_PAYMENT_UNVERIFIED');
    expect(f.store.receipts).toEqual([]);
    const row = await f.ledger.get(kenya);
    jest
      .spyOn(f.ledger, 'get')
      .mockResolvedValueOnce({ ...row, merchant: 'other' });
    await expect(f.deliver()).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
  });
});

describe('PostgreSQL callback receipt transport', () => {
  it('locates only one exact merchant/correlation dispatch and records explicit scope/null fields', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const store = new PostgresMpesaCallbackStore({ query, connect: jest.fn() });
    expect(await store.locate('174379', 'digest-1')).toBeNull();
    query.mockResolvedValue({
      rows: [
        {
          tenant_id: kenya.tenantId,
          school_id: kenya.schoolId,
          payment_id: kenya.paymentId,
        },
      ],
    });
    expect(await store.locate('174379', 'digest-1')).toEqual({
      tenantId: kenya.tenantId,
      schoolId: kenya.schoolId,
      paymentId: kenya.paymentId,
    });
    expect(query.mock.calls.at(-1)?.[1]).toEqual(['174379', 'digest-1']);
    expect(query.mock.calls.at(-1)?.[0]).toContain('callback_digest=$2');
    query.mockResolvedValue({ rows: [{}, {}] });
    await expect(store.locate('174379', 'digest-1')).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
    for (const scope of [null, kenya]) {
      await store.record({
        scope,
        merchant: '174379',
        correlationDigest: 'digest-1',
        bodyDigest: 'body-1',
        disposition: 'received',
        at: runtime.now().toISOString(),
      });
      // A delivery no dispatch names has its own table with no scope columns.
      expect(query.mock.calls.at(-1)?.[0]).toContain(
        scope
          ? 'INSERT INTO public.platform_payment_callback_receipts'
          : 'INSERT INTO public.platform_payment_callback_unmatched',
      );
      expect(query.mock.calls.at(-1)?.[1]).toEqual([
        ...(scope ? [scope.tenantId, scope.schoolId, scope.paymentId] : []),
        '174379',
        'digest-1',
        'body-1',
        'received',
        runtime.now().toISOString(),
      ]);
    }
  });
});
