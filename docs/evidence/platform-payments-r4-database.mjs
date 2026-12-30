import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { replayChain, expectedColumns, actualColumns, compare } from '../../scripts/lib/pglite-whole-chain-replay.mjs';
const require = createRequire(import.meta.url);
const load = name => require(`../../backend/src/platform-payments/${name}.ts`);
const { PostgresPlatformPaymentJournal } = load('platform-payment-postgres');
const { PostgresPlatformPaymentQuotes } = load('platform-payment-quotes');
const { PlatformPaymentJournalLedger } = load('platform-payment-ledger');
const { PlatformPaymentService } = load('platform-payment.service');
const { PlatformPaymentHttpTransport } = load('platform-payment-transport');
const { MpesaPlatformPaymentAdapter } = load('mpesa-platform-payment.adapter');
const { MpesaSandboxSubscriptionInitiation } = load('mpesa-sandbox-subscription');
const { MpesaPlatformCallbackIntake } = load('mpesa-platform-callback');
const { PostgresMpesaCallbackStore } = load('mpesa-platform-callback-postgres');
const { fingerprint } = load('platform-payment-helper');
const { db,files,failures } = await replayChain('supabase/migrations');
try {
  assert.deepEqual(failures,[]);
  console.log(`PASS R4 whole-chain PGlite replay: ${files.length} migrations, 0 failures`);
  const expected = expectedColumns(readFileSync('backend/prisma/schema.prisma','utf8'));
  assert.deepEqual(compare({models:expected.models.filter(m=>m.table.startsWith('platform_payment_'))},await actualColumns(db)).mismatches,[]);
  console.log('PASS R4 platform-payment Prisma scalar parity: 0 mismatches');
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
  const scope = { tenantId:id(500),schoolId:id(501),invoiceId:id(502),paymentId:id(503),quoteId:'quote-r4',country:'KE',currency:'KES',amountMinor:'750000' };
  await db.query(`INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Callback proof','school',$1::uuid::text,'KE')`,[scope.tenantId]);
  await db.transaction(async tx=>{
    await tx.query(`INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Callback proof','school',true)`,[scope.schoolId,scope.tenantId]);
    await tx.query(`INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,'Callback proof','KE')`,[scope.schoolId,scope.tenantId]);
  });
  await db.query(`INSERT INTO public.subscription_invoices
    (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
    VALUES ($1,$2,$1::uuid::text,7500,7500,'KES','2027-01-01','2027-04-01','2027-01-01','pending')`,[scope.invoiceId,scope.tenantId]);
  await db.query(`INSERT INTO public.subscription_payments
    (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
    VALUES ($1,$2,$3,7500,'KES','mpesa','mpesa-reservation:idem-0001','pending')`,[scope.paymentId,scope.tenantId,scope.invoiceId]);
  const pool = { query:(sql,values)=>db.query(sql,values),connect:async()=>({query:(sql,values)=>db.query(sql,values),release(){}}) };
  const runtime = {mode:'practice',now:()=>new Date('2026-12-22T12:00:00Z')};
  const custody = {consumerKey:'test-key-1',consumerSecret:'test-secret-1',passkey:'test-key-2',shortcode:'174379',environment:'sandbox',callbackSecret:'s'.repeat(32),callbackUrl:`https://callback.example.test/payments?s=${'s'.repeat(32)}`};
  const quotes = new PostgresPlatformPaymentQuotes(pool);
  await quotes.publish(scope);
  let creates = 0, correlation;
  const transport = new PlatformPaymentHttpTransport(async (url,init)=>{
    if(String(url).includes('/processrequest')) {
      creates++;
      const body=JSON.parse(init.body);
      assert.equal(body.Amount,7500); assert.equal(body.BusinessShortCode,custody.shortcode);
      const callback=new URL(body.CallBackURL);
      assert.equal(callback.searchParams.get('reservation_id'),scope.paymentId);
      assert.equal(callback.searchParams.get('reservation_tenant'),scope.tenantId);
      correlation=callback.searchParams.get('correlation'); assert.ok(correlation);
      throw new Error('lost initiation reply');
    }
    return new Response(JSON.stringify(String(url).includes('/oauth/') ? {access_token:'test-token-1'} :
      {CheckoutRequestID:'checkout-r4',MerchantRequestID:'merchant-r4',ResponseCode:'0',ResultCode:'0'}));
  });
  const journal = new PostgresPlatformPaymentJournal(pool);
  const ledger = new PlatformPaymentJournalLedger(journal,runtime);
  const adapter = new MpesaPlatformPaymentAdapter(runtime,custody,new MpesaSandboxSubscriptionInitiation(runtime,custody,quotes,journal,transport),transport,{read:async()=>null});
  const store = new PostgresMpesaCallbackStore(pool);
  const service = new PlatformPaymentService(runtime,[adapter],quotes,ledger,new MpesaPlatformCallbackIntake(runtime,adapter,ledger,store));
  await assert.rejects(service.collect(scope,'mpesa','0711111111'),/PROVIDER_OUTCOME_UNKNOWN/);
  assert.equal((await ledger.get(scope)).binding,null);
  const raw = ref=>Buffer.from(JSON.stringify({Body:{stkCallback:{CheckoutRequestID:ref,MerchantRequestID:'merchant-r4',ResultCode:0,CallbackMetadata:{Item:[{Name:'Amount',Value:1}]}}}}));
  const deliver=(bytes,c=correlation)=>service.callback('mpesa',bytes,custody.callbackSecret,c);
  const result=await deliver(raw('checkout-r4'));
  assert.equal(result.status,'indeterminate'); assert.equal(result.binding.providerRef,'checkout-r4');
  await deliver(raw('checkout-r4'));
  await service.collect(scope,'mpesa','0711111111');
  assert.equal(creates,1);
  const restarted = new PlatformPaymentJournalLedger(new PostgresPlatformPaymentJournal(pool),runtime);
  assert.deepEqual((await restarted.get(scope)).binding,result.binding);
  console.log('PASS R4 persisted lost-reply reference recovery, exact transport fields, restart and duplicate: one prompt, no invented paid evidence');
  const before=await db.query('SELECT entry FROM public.platform_payment_journal ORDER BY sequence');
  for(const bytes of [raw(undefined),raw('bad/reference'),raw('different'),raw('different'),Buffer.from('{')]) {
    await assert.rejects(deliver(bytes),/PLATFORM_PAYMENT_(UNVERIFIED|EXPECTATION_MISMATCH)/);
  }
  await assert.rejects(deliver(raw('checkout-r4'),'wrong-correlation'),/PLATFORM_PAYMENT_CALLBACK_UNCORRELATED/);
  const after=await db.query('SELECT entry FROM public.platform_payment_journal ORDER BY sequence');
  assert.deepEqual(after.rows,before.rows);
  const receipts=await db.query('SELECT * FROM public.platform_payment_callback_receipts');
  for(const disposition of ['malformed_reference','contradictory_reference','uncorrelated','accepted']) assert.ok(receipts.rows.some(r=>r.disposition===disposition));
  assert.ok(receipts.rows.every(r=>!JSON.stringify(r).includes(correlation) && !('raw' in r)));
  console.log('PASS R4 persisted malformed, dropped, contradictory and uncorrelated intake: receipts recorded, monetary journal unchanged');
  const receipt={scope,merchant:custody.shortcode,correlationDigest:fingerprint(correlation),bodyDigest:fingerprint('body'),disposition:'received',at:runtime.now().toISOString()};
  if (process.argv.includes('--mutation-receipt-scope')) {
    await db.exec('DROP TRIGGER platform_payment_callback_receipt_binding ON public.platform_payment_callback_receipts');
  }
  await assert.rejects(store.record({...receipt,correlationDigest:fingerprint('wrong')}),/PLATFORM_PAYMENT_CALLBACK_UNCORRELATED/);
  await assert.rejects(store.record({...receipt,scope:{...scope,tenantId:id(600)}}),/PLATFORM_PAYMENT_CALLBACK_UNCORRELATED/);
  await assert.rejects(store.record({...receipt,scope:{...scope,paymentId:null}}),error=>error.code==='23503' && error.detail==='MATCH FULL does not allow mixing of null and nonnull key values.');
  await assert.rejects(store.record({...receipt,bodyDigest:'bad-digest'}),/check constraint/);
  for(const statement of ['UPDATE public.platform_payment_callback_receipts SET merchant=merchant','DELETE FROM public.platform_payment_callback_receipts','TRUNCATE public.platform_payment_callback_receipts']) await assert.rejects(db.exec(statement),/PLATFORM_PAYMENT_HISTORY_IMMUTABLE/);
  for(const role of ['anon','authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    try { await assert.rejects(db.query('SELECT * FROM public.platform_payment_callback_receipts'),/permission denied/); }
    finally { await db.exec('RESET ROLE'); }
  }
  await db.exec('SET ROLE service_role');
  try { await store.record(receipt); } finally { await db.exec('RESET ROLE'); }
  assert.equal((await db.query("SELECT relrowsecurity FROM pg_class WHERE relname='platform_payment_callback_receipts'")).rows[0].relrowsecurity,true);
  console.log('PASS R4 database receipt scope/correlation guards, MATCH FULL, digest constraints, append-only history, RLS and service-role write');
  console.log('PASS R4 database proofs (PGlite only; real PostgreSQL contention not claimed)');
} finally { await db.close(); }
