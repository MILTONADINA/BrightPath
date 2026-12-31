import {
  MpesaSubscriptionDefinitiveRejection,
  MpesaSubscriptionRequestNotSentError,
} from '../finance/subscription-mpesa-provider.helper';
import { DefinitiveStripeSubscriptionRejection } from '../finance/subscription-stripe-provider.helper';
import type { PlatformPaymentQuotePort } from './platform-payment-contract';
import { PlatformSandboxDispatch } from './platform-payment-dispatch';
import { PlatformPaymentNotSent, releaseFor } from './platform-payment-failure';
import { PlatformPaymentError } from './platform-payment-helper';
import {
  PlatformPaymentJournalLedger,
  type PlatformPaymentJournalEntry,
} from './platform-payment-ledger';
import {
  PostgresPlatformPaymentJournal,
  type PlatformPaymentPool,
} from './platform-payment-postgres';
import { PostgresPlatformPaymentQuotes } from './platform-payment-quotes';
import { PlatformPaymentService } from './platform-payment.service';
import {
  quoteRow,
  storedRow,
  expected,
  kenya,
  MemoryJournal,
  mpesaCustody,
  mpesaInitiation,
  MpesaSimulator,
  replaceStripeClient,
  runtime,
  signed,
  stripeCustody,
  stripeInitiation,
  StripeSimulator,
} from './platform-payment.spec-helper';
import { MpesaPlatformPaymentAdapter } from './mpesa-platform-payment.adapter';
import { MpesaSandboxSubscriptionInitiation } from './mpesa-sandbox-subscription';
import { StripePlatformPaymentAdapter } from './stripe-platform-payment.adapter';
import { StripeSandboxSubscriptionInitiation } from './stripe-sandbox-subscription';

function fixture() {
  const journal = new MemoryJournal();
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const quotes: PlatformPaymentQuotePort = {
    load: jest.fn().mockResolvedValue(expected),
    assertOutstanding: jest.fn(),
  };
  const provider = new StripePlatformPaymentAdapter(
    runtime,
    stripeCustody,
    stripeInitiation,
    new StripeSimulator(),
  );
  return {
    journal,
    ledger,
    quotes,
    provider,
    service: new PlatformPaymentService(runtime, [provider], quotes, ledger),
  };
}
const reserved = async () => {
  const f = fixture();
  await f.ledger.reserve(expected, 'stripe', stripeCustody.merchant);
  await f.ledger.claim(expected);
  return f;
};
const dispatched: PlatformPaymentJournalEntry = {
  kind: 'dispatched',
  actor: 'server',
  at: runtime.now().toISOString(),
};
const kinds = (journal: MemoryJournal) => journal.events.map((e) => e.kind);
beforeEach(() => jest.clearAllMocks());

describe('INV-MONEY-271 what frees a claim', () => {
  it.each([
    ['not_sent', new MpesaSubscriptionRequestNotSentError()],
    ['rejected', new MpesaSubscriptionDefinitiveRejection()],
    ['rejected', new DefinitiveStripeSubscriptionRejection()],
    ['not_sent', new PlatformPaymentNotSent(new Error('read lost'))],
    [
      'stale_quote',
      new PlatformPaymentNotSent(
        new PlatformPaymentError('PLATFORM_PAYMENT_QUOTE_STALE'),
      ),
    ],
  ])('releases as %s', (reason, error) => {
    expect(releaseFor(error)?.reason).toBe(reason);
  });

  it('keeps the claim for any other failure', () => {
    expect(releaseFor(new Error('reply lost'))).toBeNull();
    expect(
      releaseFor(new PlatformPaymentError('PROVIDER_OUTCOME_UNKNOWN')),
    ).toBeNull();
  });

  it('releases a provably unsent create and answers its code', async () => {
    const { service, provider, journal } = fixture();
    jest
      .spyOn(provider, 'create')
      .mockRejectedValue(new MpesaSubscriptionRequestNotSentError());
    await expect(service.collect(expected, 'stripe')).rejects.toMatchObject({
      code: 'PROVIDER_REQUEST_NOT_SENT',
    });
    expect(kinds(journal)).toEqual(['reserved', 'claimed', 'released']);
  });

  it('decides an undispatched release inside one journal transaction', async () => {
    const unsent = await reserved();
    const released = await unsent.ledger.releaseUndispatched(expected);
    expect(released).toMatchObject({
      released: 'never_dispatched',
      status: 'failed',
    });
    await unsent.ledger.releaseUndispatched(expected);
    await unsent.ledger.release(expected, 'not_sent');
    expect(kinds(unsent.journal)).toEqual(['reserved', 'claimed', 'released']);
    const sent = await reserved();
    sent.journal.events.push(dispatched);
    expect(
      (await sent.ledger.releaseUndispatched(expected)).released,
    ).toBeUndefined();
    expect(kinds(sent.journal)).toEqual(['reserved', 'claimed', 'dispatched']);
  });

  it('records who retired a stranded attempt and on what evidence', async () => {
    const { service, journal } = await reserved();
    journal.events.push(dispatched);
    const operator = { actorId: 'operator-1', evidence: 'provider shows none' };
    await expect(
      service.retireStranded(expected, 'stripe', operator),
    ).resolves.toMatchObject({ released: 'operator_no_intent' });
    expect(journal.events.at(-1)).toMatchObject({ operator });
  });

  it('F2 cancels a never-claimed reservation with actor and evidence', async () => {
    const { service, journal } = fixture();
    const operator = { actorId: 'operator-1', evidence: 'billing withdrew it' };
    await expect(
      service.cancelReservation(expected, 'stripe', operator),
    ).resolves.toMatchObject({ released: 'cancelled', status: 'failed' });
    expect(kinds(journal)).toEqual(['reserved', 'released']);
    expect(journal.events.at(-1)).toMatchObject({
      reason: 'cancelled',
      operator,
    });
  });

  it('F2 refuses to cancel a quote of another school', async () => {
    const { service, journal, quotes } = fixture();
    jest
      .mocked(quotes.load)
      .mockResolvedValueOnce({ ...expected, schoolId: kenya.paymentId });
    await expect(
      service.cancelReservation(expected, 'stripe', {
        actorId: 'operator-1',
        evidence: 'x',
      }),
    ).rejects.toMatchObject({
      code: 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    });
    expect(journal.events).toEqual([]);
  });

  it('F3 holds a success the journal refuses as over what is due', async () => {
    const { ledger, journal } = await reserved();
    await ledger.bind(
      expected,
      { providerRef: 'pi_1', merchantRequestId: '' },
      'initiation',
    );
    const real = journal.transact.bind(journal);
    jest
      .spyOn(journal, 'transact')
      .mockRejectedValueOnce(
        new PlatformPaymentError('PLATFORM_PAYMENT_OVER_OUTSTANDING'),
      )
      .mockImplementation(real);
    const paid = {
      status: 'paid' as const,
      eventId: 'query:1',
      fingerprint: 'f',
    };
    await ledger.append(expected, paid);
    expect(journal.events.at(-1)).toMatchObject({
      observation: {
        status: 'indeterminate',
        reportedStatus: 'paid',
        mismatch: 'over_outstanding',
      },
    });
    const count = journal.events.length;
    await ledger.append(expected, paid);
    expect(journal.events).toHaveLength(count);
    expect(await ledger.get(expected)).toMatchObject({
      status: 'indeterminate',
      reconciliationRequired: true,
    });
  });

  it('F3 passes on any other journal refusal of an observation', async () => {
    const { ledger, journal } = await reserved();
    jest
      .spyOn(journal, 'transact')
      .mockRejectedValueOnce(new Error('store lost'));
    await expect(
      ledger.append(expected, {
        status: 'paid',
        eventId: 'query:1',
        fingerprint: 'f',
      }),
    ).rejects.toThrow('store lost');
  });

  it('F3 reads what is still due for one tenant, school and payment', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [{ covered: true }] });
    const quotes = new PostgresPlatformPaymentQuotes({ query });
    await quotes.assertOutstanding(expected);
    expect(query).toHaveBeenCalledWith(expect.any(String), [
      expected.tenantId,
      expected.schoolId,
      expected.paymentId,
    ]);
    for (const rows of [[{ covered: false }], []]) {
      query.mockResolvedValueOnce({ rows });
      await expect(quotes.assertOutstanding(expected)).rejects.toMatchObject({
        code: 'PLATFORM_PAYMENT_QUOTE_STALE',
      });
    }
  });

  it('F4 asks the provider about a bound request before retiring it', async () => {
    const { service, ledger, provider, journal } = await reserved();
    const binding = { providerRef: 'pi_1', merchantRequestId: '' };
    await ledger.bind(expected, binding, 'initiation');
    const operator = { actorId: 'operator-1', evidence: 'none shown' };
    const retire = () => service.retireStranded(expected, 'stripe', operator);
    const release = jest.spyOn(ledger, 'release');
    const query = jest
      .spyOn(provider, 'reconcile')
      .mockRejectedValueOnce(
        new PlatformPaymentError('PROVIDER_OUTCOME_UNKNOWN'),
      );
    await expect(retire()).rejects.toMatchObject({
      code: 'PROVIDER_OUTCOME_UNKNOWN',
    });
    expect(release).not.toHaveBeenCalled();
    query.mockResolvedValueOnce({
      status: 'paid',
      eventId: 'query:1',
      fingerprint: 'f',
    });
    await retire();
    expect(query).toHaveBeenLastCalledWith(expected, binding);
    // What it answered is journalled before the release the database judges.
    expect(journal.events.slice(-2)).toMatchObject([
      { kind: 'observed', observation: { status: 'paid' } },
      { kind: 'released', reason: 'operator_no_intent' },
    ]);
  });

  it('F5 leaves a given-up attempt alone on reconcile', async () => {
    const { service, ledger, provider, journal } = await reserved();
    journal.events.push(dispatched);
    await ledger.release(expected, 'rejected');
    const recover = jest.spyOn(provider, 'recover');
    const undispatched = jest.spyOn(ledger, 'releaseUndispatched');
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      released: 'rejected',
      binding: null,
    });
    expect(recover).not.toHaveBeenCalled();
    expect(undispatched).not.toHaveBeenCalled();
  });

  it('F5 retires nothing held under another provider account', async () => {
    const { service, ledger, journal } = fixture();
    await ledger.reserve(expected, 'stripe', 'acct_other');
    const release = jest.spyOn(ledger, 'release');
    await expect(
      service.retireStranded(expected, 'stripe', {
        actorId: 'operator-1',
        evidence: 'x',
      }),
    ).rejects.toMatchObject({
      code: 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    });
    expect(release).not.toHaveBeenCalled();
    expect(kinds(journal)).toEqual(['reserved']);
  });

  it('names a reference held elsewhere and keeps the claim', async () => {
    const { service, ledger } = fixture();
    jest
      .spyOn(ledger, 'bind')
      .mockRejectedValue(
        new PlatformPaymentError('PLATFORM_PAYMENT_REFERENCE_HELD'),
      );
    await expect(service.collect(expected, 'stripe')).rejects.toMatchObject({
      code: 'PLATFORM_PAYMENT_REFERENCE_HELD',
    });
    expect((await ledger.get(expected)).status).toBe('indeterminate');
  });

  it('refuses a send for an attempt it does not hold, without releasing it', async () => {
    const { journal, quotes } = await reserved();
    journal.events.push(dispatched);
    const initiation = new StripeSandboxSubscriptionInitiation(
      runtime,
      stripeCustody,
      ['pk', 'test', 'fixture'].join('_'),
      quotes,
      journal,
      new StripeSimulator(),
    );
    const failure: unknown = await initiation
      .initiate(expected.tenantId, expected.invoiceId, expected)
      .catch((error: unknown) => error);
    expect(releaseFor(failure)).toBeNull();
    expect(failure).toMatchObject({ code: 'PROVIDER_OUTCOME_UNKNOWN' });
  });

  it.each(['stripe', 'mpesa'])(
    'marks a custody refusal before the %s send as unsent',
    async (provider) => {
      const { journal, quotes } = await reserved();
      const released = { ...runtime, mode: 'release' as const };
      const initiate =
        provider === 'stripe'
          ? new StripeSandboxSubscriptionInitiation(
              released,
              stripeCustody,
              ['pk', 'test', 'fixture'].join('_'),
              quotes,
              journal,
              new StripeSimulator(),
            ).initiate(expected.tenantId, expected.invoiceId, expected)
          : new MpesaSandboxSubscriptionInitiation(
              released,
              mpesaCustody,
              quotes,
              journal,
            ).initiate(
              expected.tenantId,
              expected.invoiceId,
              '254712345678',
              expected,
            );
      const failure: unknown = await initiate.catch((error: unknown) => error);
      expect(releaseFor(failure)?.reason).toBe('not_sent');
    },
  );

  it('releases when the M-Pesa adapter refuses after the claim', async () => {
    const adapter = new MpesaPlatformPaymentAdapter(
      runtime,
      mpesaCustody,
      mpesaInitiation,
      new MpesaSimulator(),
    );
    const failure: unknown = await adapter
      .create(kenya, 'not-a-phone')
      .catch((error: unknown) => error);
    expect(releaseFor(failure)?.reason).toBe('not_sent');
  });

  it('marks a dispatch the journal refuses as unsent', async () => {
    const { journal, quotes } = await reserved();
    const real = journal.transact.bind(journal);
    jest
      .spyOn(journal, 'transact')
      .mockRejectedValueOnce(
        new PlatformPaymentError('PLATFORM_PAYMENT_QUOTE_STALE'),
      )
      .mockImplementation(real);
    const dispatch = new PlatformSandboxDispatch(runtime, quotes, journal);
    const failure: unknown = await dispatch
      .take(expected.tenantId, expected.invoiceId, expected)
      .catch((error: unknown) => error);
    expect(releaseFor(failure)?.reason).toBe('stale_quote');
  });

  it('leaves a given-up, unbound attempt as it is on reconcile', async () => {
    const { service, ledger, journal } = await reserved();
    await ledger.release(expected, 'not_sent');
    await expect(service.reconcile(expected, 'stripe')).resolves.toMatchObject({
      released: 'not_sent',
      status: 'failed',
    });
    expect(journal.events).toHaveLength(3);
  });

  it('quarantines a success after a failure journalled without a release', async () => {
    const { ledger, journal } = await reserved();
    await ledger.bind(expected, {
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    for (const status of ['failed', 'paid'] as const)
      journal.events.push({
        kind: 'observed',
        actor: 'provider',
        at: runtime.now().toISOString(),
        observation: { status, eventId: status, fingerprint: status },
      });
    expect((await ledger.get(expected)).status).toBe('quarantined');
  });

  it('keeps a quarantined attempt quarantined when it is released', async () => {
    const { ledger, journal } = await reserved();
    journal.events.push({
      kind: 'contradicted',
      actor: 'provider',
      at: runtime.now().toISOString(),
      eventId: 'evt-1',
      fingerprint: 'other',
    });
    await ledger.release(expected, 'not_sent');
    expect(await ledger.get(expected)).toMatchObject({
      status: 'quarantined',
      released: 'not_sent',
    });
  });

  it('refuses a recovery with no send recorded, or a day after it', async () => {
    const { journal, quotes } = await reserved();
    const initiation = new StripeSandboxSubscriptionInitiation(
      runtime,
      stripeCustody,
      ['pk', 'test', 'fixture'].join('_'),
      quotes,
      journal,
      new StripeSimulator(),
    );
    const unknown = { code: 'PROVIDER_OUTCOME_UNKNOWN' };
    await expect(initiation.recover(expected)).rejects.toMatchObject(unknown);
    journal.events.push({ ...dispatched, at: '2026-12-21T09:00:00.000Z' });
    await expect(initiation.recover(expected)).rejects.toMatchObject(unknown);
  });

  it('F3 neither creates nor serves a card intent once less is due', async () => {
    const { journal, quotes } = await reserved();
    journal.events.push(dispatched);
    jest
      .mocked(quotes.assertOutstanding)
      .mockRejectedValue(
        new PlatformPaymentError('PLATFORM_PAYMENT_QUOTE_STALE'),
      );
    const transport = new StripeSimulator();
    const request = jest.spyOn(transport, 'request');
    replaceStripeClient(transport);
    const initiation = new StripeSandboxSubscriptionInitiation(
      runtime,
      stripeCustody,
      ['pk', 'test', 'fixture'].join('_'),
      quotes,
      journal,
      transport,
    );
    const stale = { code: 'PLATFORM_PAYMENT_QUOTE_STALE' };
    await expect(initiation.recover(expected)).rejects.toMatchObject(stale);
    await expect(initiation.checkout(expected)).rejects.toMatchObject(stale);
    expect(
      request.mock.calls.filter(([input]) => !input.url.endsWith('/account')),
    ).toEqual([]);
  });

  it('never lets a refusal during recovery free the claim', async () => {
    const { journal, quotes } = await reserved();
    journal.events.push(dispatched);
    const transport = new StripeSimulator();
    const refusing = {
      request: jest.fn((input: Parameters<StripeSimulator['request']>[0]) =>
        input.method === 'POST'
          ? Promise.resolve({
              status: 400,
              body: { error: { type: 'invalid_request_error' } },
            })
          : transport.request(input),
      ),
    };
    replaceStripeClient(refusing);
    const initiation = new StripeSandboxSubscriptionInitiation(
      runtime,
      stripeCustody,
      ['pk', 'test', 'fixture'].join('_'),
      quotes,
      journal,
      refusing,
    );
    await expect(initiation.recover(expected)).rejects.toMatchObject({
      code: 'PROVIDER_OUTCOME_UNKNOWN',
    });
    // The create was really refused by the provider, not lost on the way.
    expect(refusing.request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'POST' }),
    );
  });
});

describe('INV-MONEY-271 release and reservation SQL boundary', () => {
  const pool = (query: PlatformPaymentPool['query']): PlatformPaymentPool => ({
    query,
    connect: () => Promise.resolve({ query, release: () => undefined }),
  });
  const bill = {
    tenantId: expected.tenantId,
    schoolId: expected.schoolId,
    invoiceId: expected.invoiceId,
  };

  it('asks the database for the reservation with tenant, school and invoice', async () => {
    const query = jest
      .fn()
      .mockResolvedValue({ rows: [{ id: expected.paymentId }] });
    await expect(
      new PostgresPlatformPaymentQuotes(pool(query)).reserve(bill),
    ).resolves.toBe(expected.paymentId);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining('platform_payment_reserve'),
      [bill.tenantId, bill.schoolId, bill.invoiceId],
    );
  });

  it('passes a guard refusal on by code and any other error as it is', async () => {
    const reserve = (message: string) =>
      new PostgresPlatformPaymentQuotes(
        pool(() => Promise.reject(new Error(message))),
      ).reserve(bill);
    await expect(
      reserve('PLATFORM_PAYMENT_ALREADY_PROMPTED'),
    ).rejects.toMatchObject({ code: 'PLATFORM_PAYMENT_ALREADY_PROMPTED' });
    await expect(reserve('connection lost')).rejects.toThrow('connection lost');
  });

  it('frees nothing when the terminal observation is contradicted', async () => {
    const stored: Record<string, unknown>[] = [];
    let contradict = false;
    const written: string[] = [];
    const journal = new PostgresPlatformPaymentJournal(
      pool((sql, values) => {
        if (sql.startsWith('INSERT')) {
          written.push(String(values?.[6]));
          // A guard trigger that journals a contradiction returns no row.
          if (contradict) return Promise.resolve({ rows: [] });
          stored.push(storedRow(values!, expected));
          return Promise.resolve({ rows: [{ sequence: stored.length }] });
        }
        return Promise.resolve({
          rows: sql.startsWith('SELECT j.*')
            ? stored
            : sql.startsWith('SELECT payment_id, tenant_id')
              ? [quoteRow(expected)]
              : [],
        });
      }),
    );
    const ledger = new PlatformPaymentJournalLedger(journal, runtime);
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await ledger.claim(expected);
    await ledger.bind(expected, {
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    contradict = true;
    written.length = 0;
    await expect(
      ledger.append(expected, {
        status: 'failed',
        eventId: 'evt-1',
        fingerprint: 'f',
      }),
    ).rejects.toMatchObject({ code: 'PLATFORM_PAYMENT_REPLAY_CONFLICT' });
    expect(written).toEqual(['observed']);
  });
});

describe('INV-MONEY-271 a success signed for a given-up attempt', () => {
  const signedFor = {
    tenantId: expected.tenantId,
    paymentId: expected.paymentId,
  };
  const event = (metadata?: Record<string, unknown>) =>
    Buffer.from(
      JSON.stringify({
        id: 'evt_late',
        type: 'payment_intent.succeeded',
        livemode: false,
        data: { object: { id: 'pi_test1', metadata } },
      }),
    );
  const givenUp = async () => {
    const f = await reserved();
    f.journal.events.push(dispatched);
    await f.ledger.release(expected, 'operator_no_intent', {
      actorId: 'operator-1',
      evidence: 'provider shows none',
    });
    return f;
  };
  const deliver = (service: PlatformPaymentService, raw: Buffer) =>
    service.callback('stripe', raw, signed(raw));

  it('F6 holds it, once, however often it is delivered', async () => {
    const { service, journal } = await givenUp();
    const raw = event({
      tenant_id: signedFor.tenantId,
      subscription_payment_id: signedFor.paymentId,
    });
    for (let delivery = 0; delivery < 2; delivery += 1)
      await expect(deliver(service, raw)).resolves.toMatchObject({
        status: 'quarantined',
        binding: null,
      });
    expect(journal.events.filter((e) => e.kind === 'observed')).toEqual([
      expect.objectContaining({
        observation: expect.objectContaining({
          eventId: 'evt_late',
          status: 'indeterminate',
          reportedStatus: 'paid',
        }) as object,
      }),
    ]);
  });

  it('F6 holds other money under the same intent and ignores none at all', async () => {
    const other = await givenUp();
    const simulator = jest.spyOn(other.provider, 'reconcile');
    const raw = event({
      tenant_id: signedFor.tenantId,
      subscription_payment_id: signedFor.paymentId,
    });
    simulator.mockResolvedValueOnce({
      status: 'pending',
      eventId: 'q',
      fingerprint: 'f',
    });
    await expect(deliver(other.service, raw)).resolves.toMatchObject({
      status: 'failed',
    });
    expect(kinds(other.journal)).not.toContain('observed');
    simulator.mockResolvedValueOnce({
      status: 'indeterminate',
      mismatch: 'amount_mismatch',
      eventId: 'q',
      fingerprint: 'f',
    });
    await deliver(other.service, raw);
    expect(other.journal.events.at(-1)).toMatchObject({
      observation: { mismatch: 'amount_mismatch', eventId: 'evt_late' },
    });
  });

  it('F6 leaves a bound attempt to its own reference, released or not', async () => {
    const { service, ledger, journal, provider } = await reserved();
    journal.events.push(dispatched);
    await ledger.bind(
      expected,
      { providerRef: 'pi_bound', merchantRequestId: '' },
      'initiation',
    );
    await ledger.release(expected, 'operator_no_intent', {
      actorId: 'operator-1',
      evidence: 'provider shows none',
    });
    const query = jest.spyOn(provider, 'reconcile');
    // The event names this payment but another intent than the bound one.
    const raw = event({
      tenant_id: signedFor.tenantId,
      subscription_payment_id: signedFor.paymentId,
    });
    await expect(deliver(service, raw)).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
    expect(query).not.toHaveBeenCalled();
  });

  it('F6 leaves an event that names no payment to the bound lookup', async () => {
    const { service } = await givenUp();
    await expect(deliver(service, event())).rejects.toThrow(
      'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
    );
  });
});
