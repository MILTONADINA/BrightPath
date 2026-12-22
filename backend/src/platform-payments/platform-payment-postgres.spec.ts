import {
  PostgresPlatformPaymentJournal,
  type PlatformPaymentPool,
} from './platform-payment-postgres';
import { PostgresPlatformPaymentQuotes } from './platform-payment-quotes';
import {
  expected,
  runtime,
  stripeCustody,
} from './platform-payment.spec-helper';
import {
  PlatformPaymentJournalLedger,
  type PlatformPaymentJournalEntry,
} from './platform-payment-ledger';

class SqlSimulator implements PlatformPaymentPool {
  calls: { sql: string; values?: unknown[] }[] = [];
  events: PlatformPaymentJournalEntry[] = [];
  omitWrite = false;
  failWrite = false;
  located: Record<string, unknown>[] = [];
  release = jest.fn();
  query(sql: string, values?: unknown[]) {
    this.calls.push({ sql, values });
    if (sql.startsWith('INSERT INTO public.platform_payment_journal')) {
      if (this.failWrite) return Promise.reject(new Error('write refused'));
      if (this.omitWrite) return Promise.resolve({ rows: [] });
      this.events.push(JSON.parse(String(values?.[6])));
      return Promise.resolve({ rows: [{ sequence: this.events.length }] });
    }
    if (sql.includes('SELECT entry'))
      return Promise.resolve({ rows: this.events.map((entry) => ({ entry })) });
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
    expect(JSON.parse(String(insert.values?.[6]))).toMatchObject({
      kind: 'reserved',
      actor: 'server',
      at: runtime.now().toISOString(),
    });
    expect(
      sql.calls.some((call) => call.sql.includes('pg_advisory_xact_lock')),
    ).toBe(true);
    const read = sql.calls.find((call) => call.sql.includes('SELECT entry'))!;
    expect(read.sql).toContain(
      'tenant_id=$1::uuid AND school_id=$2::uuid AND payment_id=$3::uuid',
    );
    expect(read.values).toEqual([
      expected.tenantId,
      expected.schoolId,
      expected.paymentId,
    ]);
    expect(sql.release).toHaveBeenCalledTimes(3);
  });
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
      "entry->'binding'->>'merchantRequestId'=$4",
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
  };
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
