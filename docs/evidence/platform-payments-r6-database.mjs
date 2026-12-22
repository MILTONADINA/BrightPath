// PGlite proof for round 6 (AC1, AC2 and the new journal guards). Run from the
// repository root: pnpm exec tsx docs/evidence/platform-payments-r6-database.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(import.meta.url);
const load = (name) => require(`../../backend/src/platform-payments/${name}.ts`);
const { PostgresPlatformPaymentJournal } = load('platform-payment-postgres');
const { PostgresPlatformPaymentQuotes } = load('platform-payment-quotes');
const { PlatformPaymentJournalLedger } = load('platform-payment-ledger');

const { db, files, failures } = await replayChain('supabase/migrations');
let failed = 0;
const section = async (name, body) => {
  try {
    await body();
    console.log(`PASS R6 ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL R6 ${name}: ${String(error.message).split('\n').slice(0, 3).join(' | ')}`);
  }
};
try {
  assert.deepEqual(failures, []);
  console.log(`PASS R6 whole-chain replay: ${files.length} migrations, 0 failures`);
  const pool = {
    query: (sql, values) => db.query(sql, values),
    connect: async () => ({ query: (sql, values) => db.query(sql, values), release() {} }),
  };
  const runtime = { mode: 'practice', now: () => new Date('2026-12-22T12:00:00Z') };
  const quotes = new PostgresPlatformPaymentQuotes(pool);
  const ledger = new PlatformPaymentJournalLedger(
    new PostgresPlatformPaymentJournal(pool),
    runtime
  );
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const pay = async (scope, n) => {
    const kenya = scope.country === 'KE';
    await db.query(
      `INSERT INTO public.subscription_invoices
      (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
      VALUES ($1,$2,$1::uuid::text,100,100,$3,'2027-01-01','2027-02-01','2027-01-01','pending')`,
      [scope.invoiceId, scope.tenantId, scope.currency]
    );
    await db.query(
      `INSERT INTO public.subscription_payments
      (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
      VALUES ($1,$2,$3,100,$4,$5,$6,'pending')`,
      [
        scope.paymentId,
        scope.tenantId,
        scope.invoiceId,
        scope.currency,
        kenya ? 'mpesa' : 'card',
        `reservation:${n}`,
      ]
    );
    await quotes.publish(scope);
  };
  const seed = async (n, country = 'GH') => {
    const scope = {
      tenantId: id(n),
      schoolId: id(n + 1),
      invoiceId: id(n + 2),
      paymentId: id(n + 3),
      quoteId: `quote-${n}`,
      country,
      currency: country === 'KE' ? 'KES' : 'USD',
      amountMinor: '10000',
    };
    await db.query(
      `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Proof','school',$1::uuid::text,$2)`,
      [scope.tenantId, country]
    );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Proof','school',true)`,
        [scope.schoolId, scope.tenantId]
      );
      await tx.query(
        `INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,'Proof',$3)`,
        [scope.schoolId, scope.tenantId, country]
      );
    });
    await pay(scope, n);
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
        [scope.tenantId, scope.schoolId, scope.paymentId]
      )
    ).rows.map((row) => row.entry);
  const contradictions = async (scope) =>
    (await rows(scope)).filter((e) => e.kind === 'contradicted').length;
  const insert = (scope, sequence, entry, provider = 'stripe', merchant = 'acct_test1') =>
    db.query(
      `INSERT INTO public.platform_payment_journal
      (tenant_id,school_id,payment_id,sequence,provider,merchant,entry) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
      [
        scope.tenantId,
        scope.schoolId,
        scope.paymentId,
        sequence,
        provider,
        merchant,
        JSON.stringify(entry),
      ]
    );
  const observed = (observation) => ({
    kind: 'observed',
    actor: 'server',
    at: runtime.now().toISOString(),
    observation,
  });

  const a = await seed(100);
  const b = await seed(200);
  await open(a, 'pi_a');
  await open(b, 'pi_b');
  const c = await seed(300);
  const d = { ...c, invoiceId: id(401), paymentId: id(402), quoteId: 'quote-402' };
  await pay(d, 401);
  await open(c, 'pi_c');
  await open(d, 'pi_d');

  await section(
    'AC1 a replayed identical contradiction appends no second journal fact',
    async () => {
      await ledger.append(a, { status: 'paid', eventId: 'evt-a', fingerprint: 'body-1' });
      const bad = { status: 'paid', eventId: 'evt-a', fingerprint: 'body-2' };
      await assert.rejects(ledger.append(a, bad), /REPLAY_CONFLICT/);
      const first = await rows(a);
      await assert.rejects(ledger.append(a, bad), /REPLAY_CONFLICT/);
      assert.deepEqual(await rows(a), first);
      assert.equal(await contradictions(a), 1);
    }
  );
  await section(
    'AC1 the trigger fan-out records one contradiction per intent across replays',
    async () => {
      await ledger.append(c, { status: 'paid', eventId: 'evt-shared', fingerprint: 'body-1' });
      const bad = { status: 'paid', eventId: 'evt-shared', fingerprint: 'body-2' };
      await assert.rejects(ledger.append(d, bad), /REPLAY_CONFLICT/);
      await assert.rejects(ledger.append(d, bad), /REPLAY_CONFLICT/);
      assert.deepEqual([await contradictions(c), await contradictions(d)], [1, 1]);
    }
  );
  await section('AC2 another tenant cannot make the trigger read a payment journal', async () => {
    const forged = { ...b, paymentId: a.paymentId };
    await assert.rejects(
      insert(forged, 1, { kind: 'claimed', actor: 'server', at: runtime.now().toISOString() }),
      /PLATFORM_PAYMENT_EXPECTATION_MISMATCH/
    );
  });
  await section(
    'AC2 an event id seen in one tenant neither reads, marks nor settles through another tenant',
    async () => {
      const before = await rows(a);
      await ledger.append(b, { status: 'indeterminate', eventId: 'evt-a', fingerprint: 'body-9' });
      assert.deepEqual(await rows(a), before);
      assert.equal((await rows(b)).at(-1).observation.eventId, 'evt-a');
      await assert.rejects(
        ledger.append(b, { status: 'paid', eventId: 'evt-a', fingerprint: 'body-9' }),
        /platform_payment_one_settlement_per_event/
      );
      assert.deepEqual(await rows(a), before);
    }
  );
  await section(
    'AC2 every journal or quote read in the journal trigger names tenant and school',
    async () => {
      const source = (
        await db.query(
          `SELECT pg_get_functiondef('public.platform_payment_journal_guard()'::regprocedure) AS f`
        )
      ).rows[0].f;
      const reads = source
        .split(/(?=\bFROM public\.platform_payment_)/)
        .slice(1)
        .map((part) => part.split(/;|\bLOOP\b/)[0]);
      assert.ok(reads.length >= 7, `expected the trigger reads, found ${reads.length}`);
      const open = reads.filter(
        (read) => !(/\btenant_id\s*=/.test(read) && /\bschool_id\s*=/.test(read))
      );
      assert.deepEqual(open, []);
    }
  );
  await section(
    'AC3 the database refuses paid on a callback-learned reference until the initiation reply confirms it',
    async () => {
      const k = await seed(500, 'KE');
      await open(k, null, 'mpesa', '174379');
      const ref = { providerRef: 'checkout-k', merchantRequestId: 'merchant-k' };
      await ledger.bind(k, ref, 'callback');
      const paid = { status: 'paid', eventId: 'query:k', fingerprint: 'q-k' };
      await assert.rejects(
        insert(k, (await rows(k)).length + 1, observed(paid), 'mpesa', '174379'),
        /PLATFORM_PAYMENT_REFERENCE_UNCONFIRMED/
      );
      await ledger.append(k, paid);
      assert.equal((await ledger.get(k)).status, 'indeterminate');
      await ledger.bind(k, ref);
      await ledger.append(k, paid);
      assert.equal((await ledger.get(k)).status, 'paid');
    }
  );
  await section(
    'AC4 review facts persist, hold the payment and refuse a direct paid row',
    async () => {
      const k = await seed(600, 'KE');
      await open(k, null, 'mpesa', '174379');
      await ledger.bind(k, { providerRef: 'checkout-r', merchantRequestId: 'merchant-r' });
      await ledger.append(k, {
        status: 'indeterminate',
        eventId: 'mpesa-review:1',
        fingerprint: '1',
        mpesa: {
          reason: 'duplicate_metadata',
          receipt: 'receipt-1',
          provenance: 'provider_reported_unverified',
        },
      });
      const paid = { status: 'paid', eventId: 'query:r', fingerprint: 'q-r' };
      await assert.rejects(
        insert(k, (await rows(k)).length + 1, observed(paid), 'mpesa', '174379'),
        /PLATFORM_PAYMENT_RECONCILIATION_REQUIRED/
      );
      await ledger.append(k, paid);
      assert.equal((await ledger.get(k)).status, 'indeterminate');
      for (const mpesa of [
        { reason: 'invented' },
        { phone: '254700000000' },
        { receipt: 'r', provenance: 'verified' },
      ]) {
        await assert.rejects(
          ledger.append(k, {
            status: 'indeterminate',
            eventId: `bad:${Object.keys(mpesa)}`,
            fingerprint: 'x',
            mpesa,
          }),
          /platform_payment_mpesa_review_shape/
        );
      }
    }
  );
} finally {
  await db.close();
}
console.log(
  failed ? `FAIL R6 database proofs: ${failed} section(s)` : 'PASS R6 database proofs (PGlite only)'
);
process.exitCode = failed ? 1 : 0;
