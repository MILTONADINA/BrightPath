import assert from 'node:assert/strict';
import { replayChain, expectedColumns, actualColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { PostgresPlatformPaymentJournal } = require('../../backend/src/platform-payments/platform-payment-postgres.ts');
const { PostgresPlatformPaymentQuotes } = require('../../backend/src/platform-payments/platform-payment-quotes.ts');
const { PlatformPaymentJournalLedger } = require('../../backend/src/platform-payments/platform-payment-ledger.ts');
const { PlatformPaymentService } = require('../../backend/src/platform-payments/platform-payment.service.ts');
const { PlatformPaymentHttpTransport } = require('../../backend/src/platform-payments/platform-payment-transport.ts');
const { StripeSandboxSubscriptionInitiation } = require('../../backend/src/platform-payments/stripe-sandbox-subscription.ts');
const { StripePlatformPaymentAdapter } = require('../../backend/src/platform-payments/stripe-platform-payment.adapter.ts');

const { db, files, failures } = await replayChain('supabase/migrations');
try {
  assert.deepEqual(failures, [], JSON.stringify(failures));
  console.log(`PASS whole-chain PGlite replay: ${files.length} migrations, 0 failures`);
  const expected = expectedColumns(readFileSync('backend/prisma/schema.prisma','utf8'));
  const parity = compare({models: expected.models.filter(m => m.table.startsWith('platform_payment_'))}, await actualColumns(db));
  assert.deepEqual(parity.mismatches, []);
  console.log('PASS platform-payment Prisma scalar parity: 0 mismatches');
  const sql = { query: (text, values) => db.query(text,values), connect: async () => ({
    query: (text, values) => db.query(text,values), release() {},
  }) };
  const quotes = new PostgresPlatformPaymentQuotes(sql);
  const journal = new PostgresPlatformPaymentJournal(sql);
  const ledger = new PlatformPaymentJournalLedger(journal, {mode:'practice',now:()=>new Date('2026-12-22T10:00:00Z')});
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  const seed = async n => {
    const scope = { tenantId:id(n), schoolId:id(n+1), invoiceId:id(n+2), paymentId:id(n+3),
      quoteId:`quote-${n}`, country:'GH',currency:'USD',amountMinor:'10000' };
    await db.query(`INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Payment proof','school',$1::uuid::text,'GH')`, [scope.tenantId]);
    await db.transaction(async tx => {
      await tx.query(`INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Payment proof','school',true)`, [scope.schoolId,scope.tenantId]);
      await tx.query(`INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,'Payment proof','GH')`, [scope.schoolId,scope.tenantId]);
    });
    await db.query(`INSERT INTO public.subscription_invoices
      (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
      VALUES ($1,$2,$1::uuid::text,100,100,'USD','2027-01-01','2027-02-01','2027-01-01','pending')`,[scope.invoiceId,scope.tenantId]);
    await db.query(`INSERT INTO public.subscription_payments
      (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
      VALUES ($1,$2,$3,100,'USD','card','stripe-reservation:idem-0001','pending')`,[scope.paymentId,scope.tenantId,scope.invoiceId]);
    return scope;
  };
  const a = await seed(100), b = await seed(200);
  for (const changed of [{...a,amountMinor:'10100'},{...a,schoolId:b.schoolId},{...a,tenantId:b.tenantId},{...a,currency:'KES'},{...a,country:'KE'}]) {
    await assert.rejects(quotes.publish(changed), /PLATFORM_PAYMENT_EXPECTATION_MISMATCH/);
  }
  await quotes.publish(a); await quotes.publish(a); await quotes.publish(b);
  assert.deepEqual(await quotes.load(a),a);
  await assert.rejects(quotes.load({...a,schoolId:b.schoolId}),/PLATFORM_PAYMENT_NOT_FOUND/);
  await assert.rejects(quotes.load({...a,tenantId:b.tenantId}),/PLATFORM_PAYMENT_NOT_FOUND/);
  await assert.rejects(quotes.publish({...a,quoteId:'swapped'}),/PLATFORM_PAYMENT_EXPECTATION_MISMATCH/);
  await db.query("UPDATE public.subscription_payments SET status='failed' WHERE id=$1 AND tenant_id=$2",[a.paymentId,a.tenantId]);
  await assert.rejects(quotes.load(a),/PLATFORM_PAYMENT_NOT_FOUND/);
  await db.query("UPDATE public.subscription_payments SET status='pending' WHERE id=$1 AND tenant_id=$2",[a.paymentId,a.tenantId]);
  await db.query("UPDATE public.subscription_invoices SET status='cancelled' WHERE id=$1 AND tenant_id=$2",[a.invoiceId,a.tenantId]);
  await assert.rejects(quotes.load(a),/PLATFORM_PAYMENT_NOT_FOUND/);
  await db.query("UPDATE public.subscription_invoices SET status='pending' WHERE id=$1 AND tenant_id=$2",[a.invoiceId,a.tenantId]);
  console.log('PASS retired reservation or cancelled invoice cannot authorize a new dispatch from an old quote');
  console.log('PASS persisted quote/reservation exact money, currency, country, tenant and school bindings');
  await ledger.reserve(a,'stripe','acct_test1');
  assert.equal(await ledger.claim(a),true); assert.equal(await ledger.claim(a),false);
  await ledger.bind(a,{providerRef:'pi_a',merchantRequestId:''});
  const restarted = new PlatformPaymentJournalLedger(new PostgresPlatformPaymentJournal(sql),{now:()=>new Date('2026-12-22T10:00:00Z')});
  assert.equal((await restarted.get(a)).binding.providerRef,'pi_a');
  assert.deepEqual(await journal.locate('stripe','acct_test1',{providerRef:'pi_a',merchantRequestId:''}),
    {tenantId:a.tenantId,schoolId:a.schoolId,paymentId:a.paymentId});
  await assert.rejects(journal.locate('stripe','acct_other',{providerRef:'pi_a',merchantRequestId:''}),/PLATFORM_PAYMENT_NOT_FOUND/);
  await assert.rejects(ledger.get({...a,tenantId:b.tenantId}),/PLATFORM_PAYMENT_NOT_FOUND/);
  console.log('PASS persisted journal restart, one claim, scoped read and authenticated-reference locator');
  await assert.rejects(db.query(`INSERT INTO public.platform_payment_journal
    (payment_id,tenant_id,school_id,sequence,provider,merchant,entry)
    VALUES ($1,$2,$3,4,'stripe','acct_test1',$4::jsonb)`,[a.paymentId,a.tenantId,a.schoolId,
      JSON.stringify({kind:'dispatched',actor:null,at:'2026-12-22T10:00:00Z'})]),/check constraint/);
  console.log('PASS database audit actor cannot be JSON null');
  for (const table of ['platform_payment_quotes','platform_payment_journal']) {
    for (const statement of [`UPDATE public.${table} SET tenant_id=tenant_id`,`DELETE FROM public.${table}`,`TRUNCATE public.${table} CASCADE`]) {
      await assert.rejects(db.exec(statement),/PLATFORM_PAYMENT_HISTORY_IMMUTABLE/);
    }
    for (const role of ['anon','authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      try { await assert.rejects(db.query(`SELECT * FROM public.${table}`),/permission denied/); }
      finally { await db.exec('RESET ROLE'); }
    }
  }
  const rls = await db.query(`SELECT relname,relrowsecurity FROM pg_class WHERE relname IN ('platform_payment_quotes','platform_payment_journal')`);
  assert.equal(rls.rows.length,2); assert.ok(rls.rows.every(r=>r.relrowsecurity));
  console.log('PASS quote/journal UPDATE DELETE TRUNCATE refusal and anon/authenticated isolation with RLS enabled');
  await ledger.reserve(b,'stripe','acct_test1'); await ledger.claim(b);
  await assert.rejects(ledger.bind(b,{providerRef:'pi_a',merchantRequestId:''}),/platform_payment_provider_reference/);
  await ledger.bind(b,{providerRef:'pi_b',merchantRequestId:''});
  await ledger.append(a,{status:'paid',eventId:'evt-1',fingerprint:'body-1'});
  await ledger.append(a,{status:'paid',eventId:'evt-1',fingerprint:'body-1'});
  await ledger.append(a,{status:'failed',eventId:'evt-2',fingerprint:'body-2'});
  assert.equal((await ledger.get(a)).status,'paid');
  const count = await db.query(`SELECT count(*)::int AS n FROM public.platform_payment_journal WHERE payment_id=$1 AND entry->>'kind'='observed'`,[a.paymentId]);
  assert.equal(count.rows[0].n,2);
  await assert.rejects(ledger.append(b,{status:'paid',eventId:'evt-1',fingerprint:'body-3'}),/platform_payment_one_settlement_per_event/);
  // AC2 (round 6): tenant B can neither settle with nor mark tenant A's event.
  assert.equal((await ledger.get(a)).status,'paid'); assert.equal((await ledger.get(b)).status,'pending');
  console.log('PASS exact duplicate dedup, paid monotonicity, reference uniqueness and one settlement per event id across tenants');
  const before = await db.query('SELECT count(*)::int AS n FROM public.platform_payment_journal');
  await assert.rejects(journal.transact(a,()=>{throw new Error('rollback proof');}),/rollback proof/);
  const after = await db.query('SELECT count(*)::int AS n FROM public.platform_payment_journal');
  assert.deepEqual(after.rows,before.rows);
  console.log('PASS transaction rollback leaves append-only audit history unchanged');
  const c = await seed(300);
  await quotes.publish(c);
  const runtime = {mode:'practice',now:()=>new Date('2026-12-22T10:00:00Z')};
  const custody = {merchant:'acct_test1',secretKey:['sk','test','fixture'].join('_'),webhookSecret:['whsec','fixture'].join('_')};
  const wire=[];
  const intent={id:'pi_c',amount:10000,amount_received:10000,currency:'usd',livemode:false,status:'succeeded',client_secret:'test-secret-1',
    metadata:{tenant_id:c.tenantId,invoice_id:c.invoiceId,subscription_payment_id:c.paymentId}};
  const transport = new PlatformPaymentHttpTransport(async (url,input) => {
    wire.push({url:String(url),...input});
    return new Response(JSON.stringify(String(url).endsWith('/account') ? {id:custody.merchant} : intent));
  });
  const initiation = new StripeSandboxSubscriptionInitiation(runtime,custody,['pk','test','fixture'].join('_'),quotes,journal,transport);
  const adapter = new StripePlatformPaymentAdapter(runtime,custody,initiation,transport);
  const service = new PlatformPaymentService(runtime,[adapter],quotes,ledger);
  const collected = await service.collect(c,'stripe');
  assert.equal(collected.binding.providerRef,'pi_c');
  const request = wire.find(call=>call.method==='POST');
  assert.deepEqual(Object.fromEntries(new URLSearchParams(request.body)),{
    amount:'10000',currency:'usd','metadata[tenant_id]':c.tenantId,'metadata[invoice_id]':c.invoiceId,
    'metadata[subscription_payment_id]':c.paymentId,'payment_method_types[]':'card'});
  assert.equal(request.headers['Idempotency-Key'],c.paymentId);
  await service.collect(c,'stripe');
  assert.equal(wire.filter(call=>call.method==='POST').length,1);
  assert.equal((await service.reconcile(c,'stripe')).status,'paid');
  assert.equal((await initiation.checkout(c)).client_secret,'test-secret-1');
  const persisted = await db.query('SELECT entry::text FROM public.platform_payment_journal WHERE payment_id=$1',[c.paymentId]);
  assert.ok(persisted.rows.every(row=>!row.entry.includes('test-secret-1') && !row.entry.includes('client_secret')));
  console.log('PASS persisted Stripe quote -> claim -> exact card-only transport -> binding -> verified paid -> transient checkout; one create, no journalled checkout secret');
  const d = {...c,invoiceId:id(401),paymentId:id(402),quoteId:'quote-402'};
  await db.query(`INSERT INTO public.subscription_invoices
    (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
    SELECT $1,tenant_id,$1::uuid::text,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status
    FROM public.subscription_invoices WHERE id=$2 AND tenant_id=$3`,[d.invoiceId,c.invoiceId,c.tenantId]);
  await db.query(`INSERT INTO public.subscription_payments
    (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
    VALUES ($1,$2,$3,100,'USD','card','stripe-reservation:idem-0002','pending')`,[d.paymentId,d.tenantId,d.invoiceId]);
  await quotes.publish(d); await ledger.reserve(d,'stripe','acct_test1'); await ledger.claim(d);
  await ledger.bind(d,{providerRef:'pi_d',merchantRequestId:''});
  await ledger.append(c,{status:'paid',eventId:'evt-shared-scope',fingerprint:'body-1'});
  await assert.rejects(ledger.append(d,{status:'paid',eventId:'evt-shared-scope',fingerprint:'body-2'}),/PLATFORM_PAYMENT_REPLAY_CONFLICT/);
  assert.equal((await ledger.get(c)).status,'quarantined'); assert.equal((await ledger.get(d)).status,'quarantined');
  console.log('PASS atomic contradiction fan-out quarantines both known intents within the admitted tenant and school');
  console.log('PASS platform payment database proofs (PGlite; no real PostgreSQL contention claim)');
} finally { await db.close(); }
