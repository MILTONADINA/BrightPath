import {
  PostgresPlatformPaymentJournal,
  type PlatformPaymentPool,
} from './platform-payment-postgres';
import { PostgresPlatformPaymentQuotes } from './platform-payment-quotes';
import {
  expected,
  quoteRow,
  runtime,
  storedRow,
  stripeCustody,
} from './platform-payment.spec-helper';
import { journalEntry } from './platform-payment-journal-row';
import {
  PlatformPaymentJournalLedger,
  type PlatformPaymentJournalEntry,
} from './platform-payment-ledger';
import { strippingPool } from './platform-payment-pool.spec-helper';

class SqlSimulator implements PlatformPaymentPool {
  calls: { sql: string; values?: unknown[] }[] = [];
  rows: Record<string, unknown>[] = [];
  get events(): PlatformPaymentJournalEntry[] {
    return this.rows.map(journalEntry);
  }
  omitWrite = false;
  failWrite = false;
  failWith?: Error;
  located: Record<string, unknown>[] = [];
  release = jest.fn();
  query(sql: string, values?: unknown[]) {
    this.calls.push({ sql, values });
    if (sql.startsWith('INSERT INTO public.platform_payment_journal')) {
      if (this.failWith) return Promise.reject(this.failWith);
      if (this.failWrite) return Promise.reject(new Error('write refused'));
      if (this.omitWrite) return Promise.resolve({ rows: [] });
      this.rows.push(storedRow(values!, expected));
      return Promise.resolve({ rows: [{ sequence: this.rows.length }] });
    }
    if (sql.startsWith('SELECT j.*'))
      return Promise.resolve({ rows: this.rows });
    if (sql.startsWith('SELECT payment_id, tenant_id'))
      return Promise.resolve({ rows: [quoteRow(expected)] });
    return Promise.resolve({ rows: this.located });
  }
  connect() {
    return Promise.resolve({
      query: (sql: string, values?: unknown[]) => this.query(sql, values),
      release: this.release,
    });
  }
}

describe('PostgreSQL journal transaction and scope transport', () => {
  it('hands exact scope, sequence, account and audited entries across SQL boundary', async () => {
    const sql = new SqlSimulator();
    const ledger = new PlatformPaymentJournalLedger(
      new PostgresPlatformPaymentJournal(sql),
      runtime,
    );
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await ledger.claim(expected);
    expect((await ledger.get(expected)).expected).toEqual(expected);
    const insert = sql.calls.find((call) => call.sql.startsWith('INSERT'))!;
    expect(insert.values?.slice(0, 6)).toEqual([
      expected.tenantId,
      expected.schoolId,
      expected.paymentId,
      1,
      'stripe',
      stripeCustody.merchant,
    ]);
    expect(insert.values?.slice(6, 9)).toEqual([
      'reserved',
      'server',
      runtime.now().toISOString(),
    ]);
    // What is owed is never copied onto the journal row.
    expect(insert.values).not.toContain(expected.amountMinor);
    expect(insert.values).not.toContain(expected.currency);
    expect(
      sql.calls.some((call) => call.sql.includes('pg_advisory_xact_lock')),
    ).toBe(true);
    const read = sql.calls.find((call) => call.sql.startsWith('SELECT j.*'))!;
    expect(read.sql).toContain(
      'j.tenant_id=$1::uuid AND j.school_id=$2::uuid AND j.payment_id=$3::uuid',
    );
    expect(read.values).toEqual([
      expected.tenantId,
      expected.schoolId,
      expected.paymentId,
    ]);
    expect(sql.release).toHaveBeenCalledTimes(3);
  });
  it.each([
    ['amount', { amountMinor: '1' }],
    ['currency', { currency: 'KES' as const }],
    ['quote', { quoteId: 'swapped' }],
    ['invoice', { invoiceId: expected.paymentId }],
    ['country', { country: 'NG' }],
  ])(
    'journals no reservation whose %s differs from the quote',
    async (_, change) => {
      const sql = new SqlSimulator();
      await expect(
        new PlatformPaymentJournalLedger(
          new PostgresPlatformPaymentJournal(sql),
          runtime,
        ).reserve({ ...expected, ...change }, 'stripe', stripeCustody.merchant),
      ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
      expect(sql.rows).toEqual([]);
      expect(sql.calls.at(-1)?.sql).toBe('ROLLBACK');
    },
  );
  it('requires an initial reservation and rolls back an invalid append', async () => {
    const sql = new SqlSimulator();
    await expect(
      new PostgresPlatformPaymentJournal(sql).transact(expected, () => ({
        entries: [
          { kind: 'claimed', actor: 'server', at: runtime.now().toISOString() },
        ],
        value: 1,
      })),
    ).rejects.toThrow('PLATFORM_PAYMENT_NOT_FOUND');
    expect(sql.calls.at(-1)?.sql).toBe('ROLLBACK');
    expect(sql.release).toHaveBeenCalled();
  });
  it('rolls back write failures but commits database quarantine before replay refusal', async () => {
    const sql = new SqlSimulator();
    const ledger = new PlatformPaymentJournalLedger(
      new PostgresPlatformPaymentJournal(sql),
      runtime,
    );
    sql.failWrite = true;
    await expect(
      ledger.reserve(expected, 'stripe', stripeCustody.merchant),
    ).rejects.toThrow('write refused');
    expect(sql.calls.at(-1)?.sql).toBe('ROLLBACK');
    sql.failWrite = false;
    sql.omitWrite = true;
    await expect(
      ledger.reserve(expected, 'stripe', stripeCustody.merchant),
    ).rejects.toThrow('PLATFORM_PAYMENT_REPLAY_CONFLICT');
    expect(sql.calls.at(-1)?.sql).toBe('COMMIT');
  });
  it('AC3 turns a reused settling event id into a stable refusal and one fact in the caller scope', async () => {
    const sql = new SqlSimulator();
    const ledger = new PlatformPaymentJournalLedger(
      new PostgresPlatformPaymentJournal(sql),
      runtime,
    );
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await ledger.claim(expected);
    await ledger.bind(expected, {
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    const query = sql.query.bind(sql);
    let failure = {
      code: '23505',
      constraint: 'platform_payment_one_settlement_per_event',
    };
    jest.spyOn(sql, 'query').mockImplementation((text, values) => {
      if (
        text.startsWith('INSERT INTO public.platform_payment_journal') &&
        values?.[6] === 'observed'
      )
        return Promise.reject(Object.assign(new Error('raw'), failure));
      return query(text, values);
    });
    const paid = {
      status: 'paid' as const,
      eventId: 'evt-reused',
      fingerprint: 'body-1',
    };
    for (let delivery = 0; delivery < 2; delivery++)
      await expect(ledger.append(expected, paid)).rejects.toThrow(
        'PLATFORM_PAYMENT_REPLAY_CONFLICT',
      );
    expect(sql.events.filter((e) => e.kind === 'contradicted')).toEqual([
      {
        kind: 'contradicted',
        actor: 'provider',
        at: runtime.now().toISOString(),
        eventId: 'evt-reused',
        fingerprint: 'body-1',
      },
    ]);
    expect(
      sql.calls.some(
        (call) => call.sql === 'ROLLBACK TO SAVEPOINT platform_payment_entry',
      ),
    ).toBe(true);
    for (const other of [
      { code: '23505', constraint: 'platform_payment_one_binding' },
      { code: '23503', constraint: failure.constraint },
    ]) {
      failure = other;
      await expect(
        ledger.append(expected, { ...paid, eventId: 'evt-other' }),
      ).rejects.toThrow('raw');
      expect(sql.calls.at(-1)?.sql).toBe('ROLLBACK');
    }
  });
  it.each([
    ['surfaces both fields', undefined, 'PLATFORM_PAYMENT_REPLAY_CONFLICT'],
    ['strips the code', 'code' as const, 'driver refusal'],
    ['strips the constraint', 'constraint' as const, 'driver refusal'],
  ])('AC4 a pool that %s', async (_, dropped, outcome) => {
    const sql = new SqlSimulator();
    const query = sql.query.bind(sql);
    jest.spyOn(sql, 'query').mockImplementation((text, values) =>
      text.startsWith('INSERT') && values?.[6] === 'observed'
        ? Promise.reject(
            Object.assign(new Error('driver refusal'), {
              code: '23505',
              constraint: 'platform_payment_one_settlement_per_event',
            }),
          )
        : query(text, values),
    );
    const ledger = new PlatformPaymentJournalLedger(
      new PostgresPlatformPaymentJournal(
        dropped ? strippingPool(sql, dropped) : sql,
      ),
      runtime,
    );
    await ledger.reserve(expected, 'stripe', stripeCustody.merchant);
    await ledger.claim(expected);
    await ledger.bind(expected, {
      providerRef: 'pi_test1',
      merchantRequestId: '',
    });
    await expect(
      ledger.append(expected, {
        status: 'paid',
        eventId: 'evt-reused',
        fingerprint: 'body-1',
      }),
    ).rejects.toThrow(outcome);
  });
  it('F12 reads back the quote a reservation has, or null', async () => {
    const sql = new SqlSimulator(),
      quotes = new PostgresPlatformPaymentQuotes(sql);
    const owner = {
      tenantId: expected.tenantId,
      schoolId: expected.schoolId,
      paymentId: expected.paymentId,
    };
    await expect(quotes.find(owner)).resolves.toBeNull();
    sql.located = [
      {
        invoice_id: expected.invoiceId,
        quote_id: expected.quoteId,
        country: expected.country,
        currency: expected.currency,
        amount_minor: expected.amountMinor,
      },
    ];
    await expect(quotes.find(owner)).resolves.toEqual(expected);
    expect(sql.calls.at(-1)?.values).toEqual([
      owner.tenantId,
      owner.schoolId,
      owner.paymentId,
    ]);
  });
  it('F6 finds a released attempt only under its own tenant, payment and account', async () => {
    const sql = new SqlSimulator(),
      journal = new PostgresPlatformPaymentJournal(sql);
    const signedFor = {
      tenantId: expected.tenantId,
      paymentId: expected.paymentId,
    };
    await expect(
      journal.locateReleased('stripe', 'acct_test1', signedFor),
    ).resolves.toBeNull();
    sql.located = [
      {
        tenant_id: expected.tenantId,
        school_id: expected.schoolId,
        payment_id: expected.paymentId,
      },
    ];
    await expect(
      journal.locateReleased('stripe', 'acct_test1', signedFor),
    ).resolves.toEqual({
      tenantId: expected.tenantId,
      schoolId: expected.schoolId,
      paymentId: expected.paymentId,
    });
    expect(sql.calls.at(-1)?.values).toEqual([
      expected.tenantId,
      expected.paymentId,
      'stripe',
      'acct_test1',
    ]);
    expect(sql.calls.at(-1)?.sql).toContain("AND kind='released'");
  });
  it('locates only the exact authenticated provider, merchant and two references', async () => {
    const sql = new SqlSimulator(),
      journal = new PostgresPlatformPaymentJournal(sql);
    const binding = { providerRef: 'pi_test1', merchantRequestId: '' };
    await expect(
      journal.locate('stripe', 'acct_test1', binding),
    ).rejects.toThrow('PLATFORM_PAYMENT_NOT_FOUND');
    sql.located = [
      {
        tenant_id: expected.tenantId,
        school_id: expected.schoolId,
        payment_id: expected.paymentId,
      },
    ];
    await expect(
      journal.locate('stripe', 'acct_test1', binding),
    ).resolves.toEqual({
      tenantId: expected.tenantId,
      schoolId: expected.schoolId,
      paymentId: expected.paymentId,
    });
    expect(sql.calls.at(-1)?.values).toEqual([
      'stripe',
      'acct_test1',
      'pi_test1',
      '',
    ]);
    expect(sql.calls.at(-1)?.sql).toContain(
      'provider_ref=$3 AND merchant_request_id=$4',
    );
    sql.located.push(sql.located[0]);
    await expect(
      journal.locate('stripe', 'acct_test1', binding),
    ).rejects.toThrow('PLATFORM_PAYMENT_NOT_FOUND');
  });
});

describe('immutable PostgreSQL quote projection', () => {
  const row = {
    payment_id: expected.paymentId,
    tenant_id: expected.tenantId,
    school_id: expected.schoolId,
    invoice_id: expected.invoiceId,
    quote_id: expected.quoteId,
    country: expected.country,
    currency: expected.currency,
    amount_minor: expected.amountMinor,
    prompted_elsewhere: false,
  };
  it('refuses a reservation prompted elsewhere, or a row that cannot say', async () => {
    const sql = new SqlSimulator(),
      quotes = new PostgresPlatformPaymentQuotes(sql);
    for (const prompted_elsewhere of [true, undefined]) {
      sql.located = [{ ...row, prompted_elsewhere }];
      await expect(quotes.load(expected)).rejects.toThrow(
        'PLATFORM_PAYMENT_ALREADY_PROMPTED',
      );
    }
    expect(sql.calls[0].sql).toContain('AS prompted_elsewhere');
    expect(sql.calls[0].sql).toContain(
      'j.tenant_id=q.tenant_id AND j.school_id=q.school_id AND j.payment_id=q.payment_id',
    );
  });
  it('returns a guard refusal as its stable code', async () => {
    const sql = new SqlSimulator();
    sql.failWith = new Error('PLATFORM_PAYMENT_ALREADY_PROMPTED');
    await expect(
      new PostgresPlatformPaymentJournal(sql).transact(expected, () => ({
        entries: [
          {
            kind: 'reserved',
            actor: 'server',
            at: runtime.now().toISOString(),
            record: {
              expected,
              provider: 'stripe',
              merchant: stripeCustody.merchant,
              binding: null,
              status: 'pending',
            },
          },
        ],
        value: 1,
      })),
    ).rejects.toMatchObject({ code: 'PLATFORM_PAYMENT_ALREADY_PROMPTED' });
  });
  it('names a reference bound elsewhere and keeps any other duplicate raw', async () => {
    const sql = new SqlSimulator();
    const journal = new PostgresPlatformPaymentJournal(sql);
    await new PlatformPaymentJournalLedger(journal, runtime).reserve(
      expected,
      'stripe',
      stripeCustody.merchant,
    );
    const bind = () =>
      journal.transact(expected, () => ({
        entries: [
          {
            kind: 'bound',
            actor: 'server',
            at: runtime.now().toISOString(),
            binding: { providerRef: 'pi_test1', merchantRequestId: '' },
          },
        ],
        value: undefined,
      }));
    sql.failWith = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'platform_payment_provider_reference',
    });
    await expect(bind()).rejects.toMatchObject({
      code: 'PLATFORM_PAYMENT_REFERENCE_IN_USE',
    });
    sql.failWith = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'platform_payment_one_binding',
    });
    await expect(bind()).rejects.toThrow('duplicate key');
  });
  it('rethrows a rejection that is not an error, after the rollback', async () => {
    const sql = new SqlSimulator();
    const query = jest.spyOn(sql, 'query').mockRejectedValueOnce('lost');
    await expect(
      new PostgresPlatformPaymentJournal(sql).transact(expected, () => ({
        entries: [],
        value: 1,
      })),
    ).rejects.toBe('lost');
    expect(query).toHaveBeenLastCalledWith('ROLLBACK', undefined);
    expect(sql.release).toHaveBeenCalledTimes(1);
  });
  it('publishes once and reads back exact values, with all three scope predicates', async () => {
    const sql = new SqlSimulator();
    sql.located = [row];
    const quotes = new PostgresPlatformPaymentQuotes(sql);
    await quotes.publish(expected);
    expect(sql.calls[0].values).toEqual([
      expected.paymentId,
      expected.tenantId,
      expected.schoolId,
      expected.invoiceId,
      expected.quoteId,
      expected.country,
      expected.currency,
      expected.amountMinor,
    ]);
    expect(sql.calls[1].sql).toContain(
      'q.tenant_id=$1::uuid AND q.school_id=$2::uuid AND q.payment_id=$3::uuid',
    );
    expect(sql.calls[1].sql).toContain('p.amount*100=q.amount_minor');
    expect(sql.calls[1].sql).toContain("p.status='pending'");
    expect(sql.calls[1].sql).toContain(
      "i.status IN ('pending','partial','overdue')",
    );
    await expect(
      quotes.publish({ ...expected, quoteId: 'swapped' }),
    ).rejects.toThrow('PLATFORM_PAYMENT_EXPECTATION_MISMATCH');
  });
  it('refuses missing, ambiguous, corrupt or non-exact quote rows', async () => {
    const sql = new SqlSimulator(),
      quotes = new PostgresPlatformPaymentQuotes(sql);
    await expect(quotes.load(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
    sql.located = [row, row];
    await expect(quotes.load(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
    sql.located = [{ ...row, currency: 'EUR' }];
    await expect(quotes.load(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_INVALID_QUOTE',
    );
    sql.located = [{ ...row, amount_minor: '0' }];
    await expect(quotes.load(expected)).rejects.toThrow(
      'PLATFORM_PAYMENT_INVALID_QUOTE',
    );
  });
});
