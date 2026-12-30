// PGlite proof for round 8 (AC3 row-level security, AC4 pool errors). Run from
// the repository root: pnpm exec tsx docs/evidence/platform-payments-r8-database.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(import.meta.url);
const load = (name) => require(`../../backend/src/platform-payments/${name}.ts`);
const { PostgresPlatformPaymentJournal } = load('platform-payment-postgres');
const { PostgresPlatformPaymentQuotes } = load('platform-payment-quotes');
const { PlatformPaymentJournalLedger } = load('platform-payment-ledger');

const TABLES = [
  'platform_payment_callback_receipts',
  'platform_payment_journal',
  'platform_payment_quotes',
];
const { db, files, failures } = await replayChain('supabase/migrations');
let failed = 0;
const section = async (name, body) => {
  try {
    await body();
    console.log(`PASS R8 ${name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL R8 ${name}: ${String(error.message).split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 5).join(' | ')}`);
  }
};
try {
  assert.deepEqual(failures, []);
  console.log(`PASS R8 whole-chain replay: ${files.length} migrations, 0 failures`);
  const pool = {
    query: (sql, values) => db.query(sql, values),
    connect: async () => ({ query: (sql, values) => db.query(sql, values), release() {} }),
  };
  const runtime = { mode: 'practice', now: () => new Date('2026-12-22T12:00:00Z') };
  const quotes = new PostgresPlatformPaymentQuotes(pool);
  const ledger = new PlatformPaymentJournalLedger(new PostgresPlatformPaymentJournal(pool), runtime);
  const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const seed = async (n) => {
    const scope = {
      tenantId: id(n), schoolId: id(n + 1), invoiceId: id(n + 2), paymentId: id(n + 3),
      quoteId: `quote-${n}`, country: 'GH', currency: 'USD', amountMinor: '10000',
    };
    await db.query(
      `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Proof','school',$1::uuid::text,'GH')`,
      [scope.tenantId]
    );
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Proof','school',true)`,
        [scope.schoolId, scope.tenantId]
      );
      await tx.query(
        `INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,'Proof','GH')`,
        [scope.schoolId, scope.tenantId]
      );
    });
    await db.query(
      `INSERT INTO public.subscription_invoices
      (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
      VALUES ($1,$2,$1::uuid::text,100,100,'USD','2027-01-01','2027-02-01','2027-01-01','pending')`,
      [scope.invoiceId, scope.tenantId]
    );
    await db.query(
      `INSERT INTO public.subscription_payments
      (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
      VALUES ($1,$2,$3,100,'USD','card',$4,'pending')`,
      [scope.paymentId, scope.tenantId, scope.invoiceId, `reservation:${n}`]
    );
    await quotes.publish(scope);
    return scope;
  };
  const open = async (scope, ref, through = ledger) => {
    await through.reserve(scope, 'stripe', 'acct_test1');
    await through.claim(scope);
    await through.bind(scope, { providerRef: ref, merchantRequestId: '' });
  };
  const first = await seed(100);
  await open(first, 'pi_first');
  await db.query(
    `INSERT INTO public.platform_payment_callback_receipts
     (merchant,correlation_digest,body_digest,disposition,observed_at)
     VALUES ('174379',repeat('a',64),repeat('b',64),'uncorrelated',now())`
  );

  await section('AC3 each table has service-role read and append policies and a restrictive client refusal', async () => {
    const found = await db.query(
      `SELECT tablename, permissive, cmd, roles::text AS roles, qual, with_check FROM pg_policies
       WHERE schemaname='public' AND tablename = ANY($1) ORDER BY tablename, cmd`,
      [TABLES]
    );
    assert.deepEqual(
      found.rows.map((r) => [r.tablename, r.permissive, r.cmd, r.roles, r.qual, r.with_check]),
      TABLES.flatMap((table) => [
        [table, 'RESTRICTIVE', 'ALL', '{anon,authenticated}', 'false', 'false'],
        [table, 'PERMISSIVE', 'INSERT', '{service_role}', null, 'true'],
        [table, 'PERMISSIVE', 'SELECT', '{service_role}', 'true', null],
      ])
    );
  });

  await section('AC3 a client role reads and writes nothing even after a mistaken grant and permissive policy', async () => {
    for (const table of TABLES)
      for (const role of ['anon', 'authenticated']) {
        await db.exec(`BEGIN;
          GRANT USAGE ON SCHEMA public TO ${role};
          GRANT SELECT, INSERT ON public.${table} TO ${role};
          CREATE POLICY planted ON public.${table} FOR ALL TO ${role} USING (true) WITH CHECK (true);
          ALTER TABLE public.${table} DISABLE TRIGGER USER;
          SET LOCAL ROLE ${role};`);
        try {
          const seen = await db.query(`SELECT count(*)::int AS n FROM public.${table}`);
          assert.equal(seen.rows[0].n, 0, `${role} read ${table}`);
          await assert.rejects(db.query(`INSERT INTO public.${table} DEFAULT VALUES`), /row-level security/);
        } finally {
          await db.exec('ROLLBACK');
        }
      }
    for (const table of TABLES) {
      await db.exec('BEGIN; GRANT USAGE ON SCHEMA public TO service_role; SET LOCAL ROLE service_role;');
      try {
        const seen = await db.query(`SELECT count(*)::int AS n FROM public.${table}`);
        assert.ok(seen.rows[0].n > 0, `service_role cannot read ${table}`);
      } finally {
        await db.exec('ROLLBACK');
      }
    }
  });

  await section('AC4 the real driver error keeps the refusal; a pool that strips code or constraint does not', async () => {
    const { strippingPool } = load('platform-payment-pool.spec-helper');
    const paid = { status: 'paid', eventId: 'evt-reused', fingerprint: 'body-1' };
    await ledger.append(first, paid);
    let n = 200;
    const reuse = async (used) => {
      const scope = await seed((n += 100));
      const through = new PlatformPaymentJournalLedger(new PostgresPlatformPaymentJournal(used), runtime);
      await open(scope, `pi_${n}`, through);
      return through.append(scope, paid);
    };
    await assert.rejects(reuse(pool), { code: 'PLATFORM_PAYMENT_REPLAY_CONFLICT' });
    for (const dropped of ['code', 'constraint'])
      await assert.rejects(reuse(strippingPool(pool, dropped)), (error) => {
        assert.notEqual(error.code, 'PLATFORM_PAYMENT_REPLAY_CONFLICT');
        assert.match(error.message, /platform_payment_one_settlement_per_event/);
        return true;
      });
  });
} finally {
  await db.close();
}
console.log(failed ? `FAIL R8 database proofs: ${failed} section(s)` : 'PASS R8 database proofs (PGlite only)');
process.exitCode = failed ? 1 : 0;
