// PGlite proof for round 7 (AC1, AC3, AC4) on the real jsonb journal. Run from
// the repository root: pnpm exec tsx docs/evidence/platform-payments-r7-database.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(import.meta.url);
const load = (name) => require(`../../backend/src/platform-payments/${name}.ts`);
const { PostgresPlatformPaymentJournal } = load('platform-payment-postgres');
const { PostgresPlatformPaymentQuotes } = load('platform-payment-quotes');
const { PlatformPaymentJournalLedger } = load('platform-payment-ledger');
const { PlatformPaymentService } = load('platform-payment.service');
const { PlatformPaymentHttpTransport } = load('platform-payment-transport');
const { StripePlatformPaymentAdapter } = load('stripe-platform-payment.adapter');
const { StripeSandboxSubscriptionInitiation } = load('stripe-sandbox-subscription');

const { db, files, failures } = await replayChain('supabase/migrations');
let failed = 0;
const section = async (name, body) => {
  try {
    await body();
    console.log(`PASS R7 ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL R7 ${name}: ${String(error.message).split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 5).join(' | ')}`);
  }
};
try {
  assert.deepEqual(failures, []);
  console.log(`PASS R7 whole-chain replay: ${files.length} migrations, 0 failures`);
  const pool = {
    query: (sql, values) => db.query(sql, values),
    connect: async () => ({ query: (sql, values) => db.query(sql, values), release() {} }),
  };
  const runtime = { mode: 'practice', now: () => new Date('2026-12-22T12:00:00Z') };
  const quotes = new PostgresPlatformPaymentQuotes(pool);
  const journal = new PostgresPlatformPaymentJournal(pool);
  const ledger = new PlatformPaymentJournalLedger(journal, runtime);
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const school = async (tenantId, schoolId, country, newTenant) => {
    if (newTenant)
      await db.query(
        `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Proof','school',$1::uuid::text,$2)`,
        [tenantId, country]
      );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Proof','school',true)`,
        [schoolId, tenantId]
      );
      await tx.query(
        `INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,'Proof',$3)`,
        [schoolId, tenantId, country]
      );
    });
  };
  const seed = async (n, country = 'GH', tenantId = id(n), newTenant = true) => {
    const scope = {
      tenantId,
      schoolId: id(n + 1),
      invoiceId: id(n + 2),
      paymentId: id(n + 3),
      quoteId: `quote-${n}`,
      country,
      currency: country === 'KE' ? 'KES' : 'USD',
      amountMinor: '10000',
    };
    await school(tenantId, scope.schoolId, country, newTenant);
    await db.query(
      `INSERT INTO public.subscription_invoices
      (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
      VALUES ($1,$2,$1::uuid::text,100,100,$3,'2027-01-01','2027-02-01','2027-01-01','pending')`,
      [scope.invoiceId, tenantId, scope.currency]
    );
    await db.query(
      `INSERT INTO public.subscription_payments
      (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
      VALUES ($1,$2,$3,100,$4,$5,$6,'pending')`,
      [scope.paymentId, tenantId, scope.invoiceId, scope.currency,
        country === 'KE' ? 'mpesa' : 'card', `reservation:${n}`]
    );
    await quotes.publish(scope);
    return scope;
  };
  const open = async (scope, ref, provider = 'stripe', merchant = 'acct_test1') => {
    await ledger.reserve(scope, provider, merchant);
    await ledger.claim(scope);
    await ledger.bind(scope, { providerRef: ref, merchantRequestId: provider === 'mpesa' ? 'm-1' : '' });
  };
  const rows = async (scope) =>
    (
      await db.query(
        `SELECT entry FROM public.platform_payment_journal
      WHERE tenant_id=$1 AND school_id=$2 AND payment_id=$3 ORDER BY sequence`,
        [scope.tenantId, scope.schoolId, scope.paymentId]
      )
    ).rows.map((row) => row.entry);

  await section(
    'AC1 a lost Stripe create reply is recovered on the jsonb journal with exactly one further create',
    async () => {
      const scope = await seed(100);
      const merchant = 'acct_test1';
      const custody = {
        merchant,
        secretKey: ['sk', 'test', 'fixture'].join('_'),
        webhookSecret: ['whsec', 'test'].join('_'),
      };
      const posts = [];
      let accounts = 0;
      let lose = true;
      const clientSecret = ['pi_test_r7', 'secret', 'fixture'].join('_');
      const intent = {
        id: 'pi_test_r7',
        amount: 10000,
        amount_received: 10000,
        currency: 'usd',
        livemode: false,
        status: 'succeeded',
        client_secret: clientSecret,
        metadata: {
          tenant_id: scope.tenantId,
          invoice_id: scope.invoiceId,
          subscription_payment_id: scope.paymentId,
        },
      };
      const transport = new PlatformPaymentHttpTransport(async (url, init) => {
        if (String(url).endsWith('/account')) {
          accounts++;
          return new Response(JSON.stringify({ id: merchant }));
        }
        if (init.method === 'POST') {
          posts.push({ body: init.body, key: new Headers(init.headers).get('Idempotency-Key') });
          if (lose) {
            lose = false;
            throw new Error('create reply lost');
          }
        }
        return new Response(JSON.stringify(intent));
      });
      const initiation = new StripeSandboxSubscriptionInitiation(
        runtime, custody, ['pk', 'test', 'fixture'].join('_'), quotes, journal, transport);
      const service = new PlatformPaymentService(
        runtime,
        [new StripePlatformPaymentAdapter(runtime, custody, initiation, transport)],
        quotes,
        ledger
      );
      await assert.rejects(service.collect(scope, 'stripe'), /PROVIDER_OUTCOME_UNKNOWN/);
      assert.equal((await ledger.get(scope)).binding, null);
      assert.equal(posts.length, 1);
      const recovered = await service.reconcile(scope, 'stripe');
      assert.equal(recovered.binding.providerRef, 'pi_test_r7');
      assert.equal(recovered.status, 'indeterminate');
      assert.equal(posts.length, 2);
      assert.deepEqual(posts[1], posts[0]);
      assert.equal(posts[0].key, scope.paymentId);
      assert.equal((await rows(scope)).filter((e) => e.kind === 'bound').length, 1);
      assert.equal((await service.reconcile(scope, 'stripe')).status, 'paid');
      assert.equal(posts.length, 2);
      assert.ok(!JSON.stringify(await rows(scope)).includes(clientSecret));
      assert.ok(accounts >= 3);
    }
  );

  await section(
    'AC3 a settling event id reused in another tenant or school is refused and recorded in that scope only',
    async () => {
      const a = await seed(200);
      const b = await seed(300);
      const sibling = await seed(400, 'GH', a.tenantId, false);
      await open(a, 'pi_a');
      await open(b, 'pi_b');
      await open(sibling, 'pi_s');
      const paid = { status: 'paid', eventId: 'evt-reused', fingerprint: 'body-1' };
      await ledger.append(a, paid);
      const before = await rows(a);
      for (const other of [b, sibling]) {
        await assert.rejects(ledger.append(other, paid), (error) => {
          assert.equal(error.code, 'PLATFORM_PAYMENT_REPLAY_CONFLICT');
          assert.equal(error.message, 'PLATFORM_PAYMENT_REPLAY_CONFLICT');
          assert.ok(!JSON.stringify(error).includes(a.paymentId));
          return true;
        });
        const first = await rows(other);
        assert.deepEqual(
          first.filter((e) => e.kind === 'contradicted').map((e) => [e.eventId, e.fingerprint]),
          [['evt-reused', 'body-1']]
        );
        assert.equal(first.filter((e) => e.kind === 'observed').length, 0);
        assert.equal((await ledger.get(other)).status, 'quarantined');
        await assert.rejects(ledger.append(other, paid), /PLATFORM_PAYMENT_REPLAY_CONFLICT/);
        assert.deepEqual(await rows(other), first);
      }
      assert.deepEqual(await rows(a), before);
      assert.equal((await ledger.get(a)).status, 'paid');
    }
  );

  await section(
    'AC4 a provider success after a failure and a review hold is kept as a fact while the payment stays held',
    async () => {
      const k = await seed(500, 'KE');
      await open(k, 'checkout-r7', 'mpesa', '174379');
      await ledger.append(k, { status: 'failed', eventId: 'query:failed', fingerprint: 'f-1' });
      assert.equal((await ledger.get(k)).status, 'failed');
      await ledger.append(k, {
        status: 'indeterminate',
        eventId: 'mpesa-review:r7',
        fingerprint: 'r-1',
        mpesa: { reason: 'callback_query_mismatch' },
      });
      await ledger.append(k, { status: 'paid', eventId: 'query:success', fingerprint: 's-1' });
      assert.equal((await ledger.get(k)).status, 'indeterminate');
      const facts = (await rows(k))
        .filter((e) => e.kind === 'observed' && e.observation.eventId === 'query:success')
        .map((e) => [e.observation.status, e.observation.reportedStatus]);
      assert.deepEqual(facts, [['indeterminate', 'paid']]);
      assert.ok((await rows(k)).every((e) => e.observation?.status !== 'paid'));
    }
  );
} finally {
  await db.close();
}
console.log(
  failed ? `FAIL R7 database proofs: ${failed} section(s)` : 'PASS R7 database proofs (PGlite only)'
);
process.exitCode = failed ? 1 : 0;
