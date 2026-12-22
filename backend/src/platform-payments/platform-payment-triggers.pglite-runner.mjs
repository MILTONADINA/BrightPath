// Host-only PostgreSQL-engine behaviour proof of the platform-payment triggers
// and indexes on the whole committed migration chain, through the real quote,
// journal and ledger classes. No network, provider or shared stack. Run with
// `node --import tsx` from the repository root; prints one JSON report of
// section name to "ok" or the failure, for
// platform-payment-triggers.repo-contract.test.ts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const require = createRequire(import.meta.url);
const { PostgresPlatformPaymentJournal } = require('./platform-payment-postgres.ts');
const { PostgresPlatformPaymentQuotes } = require('./platform-payment-quotes.ts');
const { PlatformPaymentJournalLedger } = require('./platform-payment-ledger.ts');
const {
  reserveSubscriptionCollectionInTransaction,
} = require('../finance/subscription-collection-reservation.helper.ts');

const { db, files, failures } = await replayChain(
  fileURLToPath(new URL('../../../supabase/migrations', import.meta.url)),
);
const pool = {
  query: (sql, values) => db.query(sql, values),
  connect: async () => ({
    query: (sql, values) => db.query(sql, values),
    release() {},
  }),
};
const runtime = { mode: 'practice', now: () => new Date('2026-12-22T12:00:00Z') };
const quotes = new PostgresPlatformPaymentQuotes(pool);
const journal = new PostgresPlatformPaymentJournal(pool);
const ledger = new PlatformPaymentJournalLedger(journal, runtime);
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
let next = 1000;

const addSchool = async (tenantId, country) => {
  const schoolId = id((next += 1));
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,$1::uuid::text,'school',true)`,
      [schoolId, tenantId],
    );
    await tx.query(
      `INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,$1::uuid::text,$3)`,
      [schoolId, tenantId, country],
    );
  });
  return schoolId;
};
/** One invoice of 100.00 with its pending reservation row and no quote yet. */
const reservation = async (
  tenantId,
  schoolId,
  country = 'GH',
  reference = (paymentId) => `platform-reservation:${paymentId}`,
) => {
  const kenya = country === 'KE';
  const scope = {
    tenantId,
    schoolId,
    invoiceId: id((next += 1)),
    paymentId: id((next += 1)),
    quoteId: `quote-${next}`,
    country,
    currency: kenya ? 'KES' : 'USD',
    amountMinor: '10000',
  };
  await db.query(
    `INSERT INTO public.subscription_invoices
     (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
     VALUES ($1,$2,$1::uuid::text,100,100,$3,'2027-01-01','2027-02-01','2027-01-01','pending')`,
    [scope.invoiceId, tenantId, scope.currency],
  );
  await db.query(
    `INSERT INTO public.subscription_payments
     (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
     VALUES ($1,$2,$3,100,$4,$5,$6,'pending')`,
    [
      scope.paymentId,
      tenantId,
      scope.invoiceId,
      scope.currency,
      kenya ? 'mpesa' : 'card',
      reference(scope.paymentId, kenya),
    ],
  );
  return scope;
};
const tenant = async (country = 'GH') => {
  const tenantId = id((next += 1));
  await db.query(
    `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Proof','school',$1::uuid::text,$2)`,
    [tenantId, country],
  );
  return { tenantId, schoolId: await addSchool(tenantId, country) };
};
const seed = async (country = 'GH', at) => {
  const owner = at ?? (await tenant(country));
  const scope = await reservation(owner.tenantId, owner.schoolId, country);
  await quotes.publish(scope);
  return scope;
};
const open = async (scope, ref, provider = 'stripe', merchant = 'acct_test1') => {
  await ledger.reserve(scope, provider, merchant);
  await ledger.claim(scope);
  if (ref) await ledger.bind(scope, { providerRef: ref, merchantRequestId: '' });
};
const rows = async (scope) =>
  (
    await db.query(
      `SELECT entry FROM public.platform_payment_journal
       WHERE tenant_id=$1 AND school_id=$2 AND payment_id=$3 ORDER BY sequence`,
      [scope.tenantId, scope.schoolId, scope.paymentId],
    )
  ).rows.map((row) => row.entry);
const contradictions = async (scope) =>
  (await rows(scope)).filter((e) => e.kind === 'contradicted').length;
/** A writer that skips the ledger, to prove what the database alone refuses. */
const insert = async (scope, entry, provider = 'stripe', merchant = 'acct_test1') =>
  db.query(
    `INSERT INTO public.platform_payment_journal
     (tenant_id,school_id,payment_id,sequence,provider,merchant,entry) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
    [
      scope.tenantId,
      scope.schoolId,
      scope.paymentId,
      (await rows(scope)).length + 1,
      provider,
      merchant,
      JSON.stringify(entry),
    ],
  );
const observed = (observation) => ({
  kind: 'observed',
  actor: 'server',
  at: runtime.now().toISOString(),
  observation,
});
const paid = (eventId) => ({ status: 'paid', eventId, fingerprint: eventId });

/** Runs the platform writers under the shipped service-role grants. */
await db.exec('GRANT USAGE ON SCHEMA public TO service_role');
const asService = async (body) => {
  await db.exec('SET ROLE service_role');
  try {
    return await body();
  } finally {
    await db.exec('RESET ROLE');
  }
};
/** The dispatch entry the sandbox initiation journals just before it sends. */
const dispatch = (scope) =>
  journal.transact(scope, () => ({
    entries: [
      { kind: 'dispatched', actor: 'server', at: runtime.now().toISOString() },
    ],
    value: undefined,
  }));
/** The existing school-finance reservation helper, on the same database. */
const financeReserve = (scope, provider) =>
  db.transaction((tx) =>
    reserveSubscriptionCollectionInTransaction(
      {
        $queryRaw: async (query) =>
          (await tx.query(query.text, query.values)).rows,
      },
      { tenant_id: scope.tenantId, invoice_id: scope.invoiceId },
      provider,
    ),
  );
const handoff = (scope, reference) =>
  db.query(
    `UPDATE public.subscription_payments SET payment_reference=$3 WHERE tenant_id=$1 AND id=$2`,
    [scope.tenantId, scope.paymentId, reference],
  );
const referenceOf = async (scope) =>
  (
    await db.query(
      `SELECT payment_reference FROM public.subscription_payments WHERE tenant_id=$1 AND id=$2`,
      [scope.tenantId, scope.paymentId],
    )
  ).rows[0].payment_reference;

const report = { migrations: files.length, failures, sections: {} };
const section = async (name, body) => {
  try {
    await body();
    report.sections[name] = 'ok';
  } catch (error) {
    report.sections[name] = String(error.message)
      .split('\n')
      .slice(0, 4)
      .join(' | ');
  }
};

/** Two payments of different scope see one event id; the first is untouched. */
const isolated = async (a, b, eventId) => {
  await open(a, `ref-${a.paymentId}`);
  await open(b, `ref-${b.paymentId}`);
  await ledger.append(a, paid(eventId));
  const before = await rows(a);
  await ledger.append(b, {
    status: 'indeterminate',
    eventId,
    fingerprint: 'other-body',
  });
  assert.deepEqual(await rows(a), before);
  assert.equal(await contradictions(b), 0);
  assert.equal((await rows(b)).at(-1).observation?.eventId, eventId);
};

try {
  await section('conflict loop keeps to the writing tenant', async () => {
    await isolated(await seed(), await seed(), 'evt-tenant');
  });
  await section('conflict loop keeps to the writing school', async () => {
    const first = await seed();
    const sibling = {
      tenantId: first.tenantId,
      schoolId: await addSchool(first.tenantId, 'GH'),
    };
    await isolated(first, await seed('GH', sibling), 'evt-school');
  });
  await section('every trigger read names tenant and school', async () => {
    const functions = (
      await db.query(
        `SELECT proname, pg_get_functiondef(oid) AS f FROM pg_proc
         WHERE pronamespace='public'::regnamespace AND proname LIKE 'platform\\_payment\\_%'`,
      )
    ).rows;
    // Every platform trigger and the reserve function, not one of them.
    for (const name of [
      'journal_guard',
      'mismatch_guard',
      'outstanding_guard',
      'reconciliation_guard',
      'release_guard',
      'reservation_guard',
      'reserve',
    ])
      assert.ok(
        functions.some((fn) => fn.proname === `platform_payment_${name}`),
        name,
      );
    const reads = functions.flatMap((fn) =>
      fn.f
        .split(
          /(?=\b(?:FROM|UPDATE) public\.(?:platform_payment_|subscription_))/,
        )
        .slice(1)
        .map((part) => `${fn.proname}: ${part.split(/;|\bLOOP\b/)[0]}`),
    );
    assert.ok(reads.length >= 20, `expected the reads, found ${reads.length}`);
    const scoped = (read) =>
      /(?:FROM|UPDATE) public\.platform_payment_/.test(read.split('\n')[0])
        ? /\btenant_id\s*=\s*(?:NEW\.tenant_id|p_tenant)\b/.test(read) &&
          /\bschool_id\s*(?:=|<>)\s*(?:NEW\.school_id|p_school)\b/.test(read)
        : /\btenant_id\s*=\s*(?:NEW\.tenant_id|p_tenant|q\.tenant_id)\b/.test(
            read,
          );
    assert.deepEqual(
      reads.filter((read) => !scoped(read)),
      [],
    );
  });
  await section('a replayed contradiction fans out once per payment', async () => {
    const c = await seed();
    const d = await seed('GH', c);
    await open(c, 'ref-fan-c');
    await open(d, 'ref-fan-d');
    await ledger.append(c, paid('evt-fan'));
    const changed = { ...paid('evt-fan'), fingerprint: 'changed' };
    await assert.rejects(ledger.append(d, changed), /REPLAY_CONFLICT/);
    await assert.rejects(ledger.append(d, changed), /REPLAY_CONFLICT/);
    assert.deepEqual(
      [await contradictions(c), await contradictions(d)],
      [1, 1],
    );
  });
  await section('one event id settles one payment only', async () => {
    const a = await seed();
    const b = await seed();
    await open(a, 'ref-settle-a');
    await open(b, 'ref-settle-b');
    await ledger.append(a, paid('evt-settle'));
    await assert.rejects(
      insert(b, observed(paid('evt-settle'))),
      /platform_payment_one_settlement_per_event/,
    );
    await assert.rejects(
      ledger.append(b, paid('evt-settle')),
      /PLATFORM_PAYMENT_REPLAY_CONFLICT/,
    );
    assert.equal((await ledger.get(b)).status, 'quarantined');
  });
  await section('the database refuses paid over a review reason', async () => {
    const k = await seed('KE');
    await open(k, null, 'mpesa', '174379');
    await ledger.bind(k, { providerRef: 'checkout-r', merchantRequestId: 'm-r' });
    await ledger.append(k, {
      status: 'indeterminate',
      eventId: 'mpesa-review:1',
      fingerprint: '1',
      mpesa: { reason: 'duplicate_metadata' },
    });
    await assert.rejects(
      insert(k, observed(paid('query:r')), 'mpesa', '174379'),
      /PLATFORM_PAYMENT_RECONCILIATION_REQUIRED/,
    );
  });
  await section(
    'the database refuses paid on an unconfirmed callback reference',
    async () => {
      const k = await seed('KE');
      await open(k, null, 'mpesa', '174379');
      const ref = { providerRef: 'checkout-k', merchantRequestId: 'm-k' };
      await ledger.bind(k, ref, 'callback');
      await assert.rejects(
        insert(k, observed(paid('query:k')), 'mpesa', '174379'),
        /PLATFORM_PAYMENT_REFERENCE_UNCONFIRMED/,
      );
      await ledger.bind(k, ref);
      await insert(k, observed(paid('query:k')), 'mpesa', '174379');
    },
  );
  await section(
    'a quote overtaken by another payment is refused at collection',
    async () => {
      const a = await seed();
      await ledger.reserve(a, 'stripe', 'acct_test1');
      // 60.00 of the 100.00 invoice is completed elsewhere after publication.
      await db.query(
        `INSERT INTO public.subscription_payments
         (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
         VALUES ($1,$2,$3,60,'USD','bank_transfer','elsewhere','completed')`,
        [id((next += 1)), a.tenantId, a.invoiceId],
      );
      await assert.rejects(
        asService(() => ledger.claim(a)),
        (error) => error.code === 'PLATFORM_PAYMENT_QUOTE_STALE',
      );
      assert.deepEqual(
        (await rows(a)).map((e) => e.kind),
        ['reserved'],
      );
      assert.match(await referenceOf(a), /^platform-reservation:/);
      // Claimed while current, overtaken before the dispatch: nothing is sent.
      const b = await seed();
      await ledger.reserve(b, 'stripe', 'acct_test1');
      await ledger.claim(b);
      await db.query(
        `INSERT INTO public.subscription_payments
         (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
         VALUES ($1,$2,$3,0.01,'USD','bank_transfer','elsewhere','completed')`,
        [id((next += 1)), b.tenantId, b.invoiceId],
      );
      await assert.rejects(dispatch(b), /PLATFORM_PAYMENT_QUOTE_STALE/);
      assert.ok(!(await rows(b)).some((e) => e.kind === 'dispatched'));
      // A verified provider fact for money already collected is still recorded.
      const c = await seed();
      await open(c, 'ref-after-collect');
      await db.query(
        `UPDATE public.subscription_invoices SET status='paid' WHERE tenant_id=$1 AND id=$2`,
        [c.tenantId, c.invoiceId],
      );
      await ledger.append(c, paid('evt-after-collect'));
      assert.equal((await ledger.get(c)).status, 'paid');
    },
  );
  await section(
    'a reused provider reference is refused by code and held',
    async () => {
      const a = await seed();
      const b = await seed();
      await open(a, 'ref-reused');
      await assert.rejects(
        asService(() => open(b, 'ref-reused')),
        (error) => error.code === 'PLATFORM_PAYMENT_REFERENCE_IN_USE',
      );
      assert.ok(!(await rows(b)).some((e) => e.kind === 'bound'));
    },
  );
  await section('a mismatch record persists and refuses paid', async () => {
    const a = await seed();
    await open(a, 'ref-mismatch');
    await assert.rejects(
      insert(a, observed({ ...paid('evt-shape'), mismatch: 'amount_mismatch' })),
      /platform_payment_mismatch_shape/,
    );
    await asService(() =>
      ledger.append(a, {
        status: 'indeterminate',
        eventId: 'query:mismatch',
        fingerprint: 'm',
        mismatch: 'amount_mismatch',
      }),
    );
    await assert.rejects(
      insert(a, observed(paid('evt-after'))),
      /PLATFORM_PAYMENT_RECONCILIATION_REQUIRED/,
    );
    const row = await ledger.get(a);
    assert.deepEqual(
      [row.status, row.reconciliationRequired],
      ['indeterminate', true],
    );
  });
  await section(
    'a reservation prompted elsewhere is not quoted or loaded',
    async () => {
      const owner = await tenant();
      const prompted = await reservation(
        owner.tenantId,
        owner.schoolId,
        'GH',
        () => 'pi_finance_path',
      );
      await assert.rejects(
        quotes.publish(prompted),
        /PLATFORM_PAYMENT_ALREADY_PROMPTED/,
      );
      // Quoted while unprompted, then handed to a provider by the finance path.
      const later = await seed();
      await ledger.reserve(later, 'stripe', 'acct_test1');
      await handoff(later, 'pi_handed_off_later');
      await assert.rejects(
        quotes.load(later),
        /PLATFORM_PAYMENT_ALREADY_PROMPTED/,
      );
      await assert.rejects(
        ledger.claim(later),
        /PLATFORM_PAYMENT_ALREADY_PROMPTED/,
      );
      assert.deepEqual(
        (await rows(later)).map((e) => e.kind),
        ['reserved'],
      );
    },
  );
  await section(
    'a dispatched or paid reservation gets no second prompt or intent',
    async () => {
      for (const country of ['GH', 'KE']) {
        const provider = country === 'KE' ? 'mpesa' : 'stripe';
        const merchant = country === 'KE' ? '174379' : 'acct_test1';
        const scope = await seed(country);
        const again = () => financeReserve(scope, provider);
        await asService(async () => {
          await ledger.reserve(scope, provider, merchant);
          await ledger.claim(scope);
          await dispatch(scope);
        });
        const sent = await again();
        assert.ok(
          ['recover', 'in_progress'].includes(sent.outcome),
          `after dispatch the finance path answered ${sent.outcome}`,
        );
        // A lost reply is still recoverable: the marker is the platform's own.
        assert.equal((await quotes.load(scope)).paymentId, scope.paymentId);
        const ref = `ref-${scope.paymentId}`;
        await asService(async () => {
          await ledger.bind(scope, {
            providerRef: ref,
            merchantRequestId: '',
          });
          await ledger.append(scope, paid(`evt-${scope.paymentId}`));
        });
        const settled = await again();
        assert.ok(
          ['recover', 'in_progress'].includes(settled.outcome),
          `after paid the finance path answered ${settled.outcome}`,
        );
        // The provider reference stays off the row the finance cleanup reads.
        assert.equal(
          await referenceOf(scope),
          `platform-dispatched:${scope.paymentId}`,
        );
        assert.equal((await quotes.load(scope)).paymentId, scope.paymentId);
      }
    },
  );
} finally {
  await db.close();
}
process.stdout.write(JSON.stringify(report));
