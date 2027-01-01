// Host-only proof: the platform payment routes' services over the real journal,
// quotes and this folder's two read queries, on an in-process PostgreSQL with
// the whole committed migration chain. Provider transports are stubs.
import { createRequire } from 'node:module';
import {
  harness,
  mpesaCustody,
  stripeCustody,
} from '../platform-payments/platform-payment-money.pglite-harness.mjs';

process.env.ENCRYPTION_KEY = 'platform-payment-api-proof-encryption-key';

const require = createRequire(import.meta.url);
const assert = require('node:assert/strict');
require('@nestjs/common').Logger.overrideLogger(false);
const {
  postgresPlatformPaymentStores,
} = require('./platform-payment-stores.ts');
const {
  PlatformPaymentComposition,
} = require('./platform-payment-composition.ts');
const {
  PlatformPaymentSchoolService,
} = require('./platform-payment-school.service.ts');
const {
  PlatformPaymentReviewService,
} = require('./platform-payment-review.service.ts');
const { PlatformPaymentEvidence } = require('./platform-payment-evidence.ts');
const {
  PlatformPaymentExitService,
} = require('./platform-payment-exit.service.ts');
const {
  PlatformPaymentJournalLedger,
} = require('../platform-payments/platform-payment-ledger.ts');
const {
  StripePlatformPaymentAdapter,
} = require('../platform-payments/stripe-platform-payment.adapter.ts');
const {
  StripeSandboxSubscriptionInitiation,
} = require('../platform-payments/stripe-sandbox-subscription.ts');
const {
  MpesaPlatformPaymentAdapter,
} = require('../platform-payments/mpesa-platform-payment.adapter.ts');
const {
  MpesaSandboxSubscriptionInitiation,
} = require('../platform-payments/mpesa-sandbox-subscription.ts');

const h = await harness();
const stripe = h.stripeStub();
const mpesa = h.mpesaStub();

// Stand in for the wrapped provider clients too, so no run can reach a
// provider however a sandbox initiation calls out. Any other host throws.
const axios = require('axios');
const hosts = { 'api.stripe.com': stripe, 'sandbox.safaricom.co.ke': mpesa };
const answer = (input) => {
  const { hostname } = new URL(input.url);
  if (!hosts[hostname]) throw new Error(`unstubbed provider call: ${hostname}`);
  return hosts[hostname].request(input);
};
const viaAxios = async (input) => {
  const result = await answer(input);
  if (result.status !== 200)
    throw Object.assign(new Error('provider refused'), {
      response: { status: result.status, data: result.body },
    });
  return { data: result.body };
};
axios.post = (url, body, config) =>
  viaAxios({ method: 'POST', url, body, headers: config.headers });
axios.get = (url, config) =>
  viaAxios({ method: 'GET', url, headers: config.headers });
globalThis.fetch = async (url, init) => {
  const result = await answer({
    method: init.method === 'POST' ? 'POST' : 'GET',
    url: String(url),
    headers: init.headers,
    body: init.body,
  });
  return new Response(JSON.stringify(result.body), { status: result.status });
};

const binding = (stores) => {
  const card = new StripeSandboxSubscriptionInitiation(
    h.runtime,
    stripeCustody,
    ['pk', 'test', 'fixture'].join('_'),
    stores.quotes,
    stores.journal,
    stripe,
  );
  const mobile = new MpesaPlatformPaymentAdapter(
    h.runtime,
    mpesaCustody,
    new MpesaSandboxSubscriptionInitiation(
      h.runtime,
      mpesaCustody,
      stores.quotes,
      stores.journal,
      mpesa,
    ),
    mpesa,
  );
  return {
    runtime: h.runtime,
    providers: [
      new StripePlatformPaymentAdapter(h.runtime, stripeCustody, card, stripe),
      mobile,
    ],
    cardCheckout: card,
  };
};
// PGlite is one session: a connection is exclusive until released.
let free = Promise.resolve();
const pool = {
  query: (sql, values) => h.db.query(sql, values),
  connect: async () => {
    const before = free;
    let done;
    free = new Promise((resolve) => (done = resolve));
    await before;
    return { query: (sql, values) => h.db.query(sql, values), release: done };
  },
};
const composition = new PlatformPaymentComposition(
  postgresPlatformPaymentStores(pool),
  binding,
  {
    settle: (scope) => {
      offered.push(scope.paymentId);
      return Promise.resolve('unsettled');
    },
  },
);
const offered = [];
const school = new PlatformPaymentSchoolService(composition);
const review = new PlatformPaymentReviewService(composition);
const evidence = new PlatformPaymentEvidence(composition);
const { PlatformPaymentRedrive } = require('./platform-payment-redrive.ts');
const dropped = [];
const exits = new PlatformPaymentExitService(composition, {
  invalidateTenantCache: async (tenantId) => dropped.push(tenantId),
});

/** Harness schools use one id for the school and its organization. */
const reachOf = (scope, over = {}) => ({
  tenantId: scope.tenantId,
  tenantWide: false,
  organizationIds: [scope.schoolId],
  ...over,
});
const refusal = async (step) => {
  try {
    await step();
  } catch (error) {
    return error.getResponse ? error.getResponse().code : error.message;
  }
  return 'ADMITTED';
};
const listed = async () => {
  const ids = [];
  let cursor;
  for (let page = 0; page < 20; page += 1) {
    const answer = await review.list('operator-1', { limit: 1, cursor });
    assert.ok(answer.items.length <= 1);
    ids.push(...answer.items.map((item) => item.payment_id));
    if (!answer.next_cursor) return ids;
    cursor = answer.next_cursor;
  }
  throw new Error('the review list did not end');
};

await h.section('the quote lookup carries tenant and school', async () => {
  const mine = await h.seed('GH');
  const theirs = await h.seed('GH');
  assert.equal(
    (await school.status(reachOf(mine), mine.paymentId)).status,
    'not_started',
  );
  assert.equal(
    (
      await school.status(
        reachOf(mine, { tenantWide: true, organizationIds: [] }),
        mine.paymentId,
      )
    ).amount_minor,
    '10000',
  );
  for (const reach of [
    reachOf(mine, { organizationIds: [theirs.schoolId] }),
    reachOf(mine, { organizationIds: [] }),
    reachOf(theirs, { tenantWide: true }),
  ])
    assert.equal(
      await refusal(() => school.status(reach, mine.paymentId)),
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
  assert.deepEqual(await h.kinds(mine), []);
});

await h.section(
  'a card start, status and checkout over the journal',
  async () => {
    const scope = await h.seed('GH');
    const before = stripe.posts;
    const started = await school.start(reachOf(scope), scope.paymentId);
    const again = await school.start(reachOf(scope), scope.paymentId);
    assert.equal(started.status, 'pending');
    assert.deepEqual(again, started);
    assert.equal(stripe.posts - before, 1);
    const checkout = await school.cardCheckout(reachOf(scope), scope.paymentId);
    assert.ok(checkout.client_secret.startsWith('cs_'));
    const stored = await h.db.query(
      `SELECT j::text AS entry FROM public.platform_payment_journal j
     WHERE tenant_id=$1 AND school_id=$2 AND payment_id=$3`,
      [scope.tenantId, scope.schoolId, scope.paymentId],
    );
    assert.ok(
      stored.rows.every((row) => !row.entry.includes(checkout.client_secret)),
    );
    // Once the reservation is no longer pending, a repeat still answers the payment.
    await h.db.query(
      `UPDATE public.subscription_payments SET status='completed' WHERE tenant_id=$1 AND id=$2`,
      [scope.tenantId, scope.paymentId],
    );
    assert.equal(
      (await school.start(reachOf(scope), scope.paymentId)).status,
      'pending',
    );
    assert.equal(stripe.posts - before, 1);
  },
);

await h.section('sign-up evidence reads the reservation', async () => {
  const scope = await h.seed('GH');
  const key = {
    tenantId: scope.tenantId,
    schoolId: scope.schoolId,
    paymentId: scope.paymentId,
  };
  assert.equal(await evidence.reserved(key), null);
  await school.start(reachOf(scope), scope.paymentId);
  assert.deepEqual(await evidence.reserved(key), {
    provider: 'stripe',
    merchant: stripeCustody.merchant,
  });
  const read = await evidence.reconcile(key, 'stripe');
  assert.equal(read.status, 'pending');
  assert.equal(read.expected.amountMinor, '10000');
  assert.equal(read.expected.quoteId, scope.quoteId);
});

await h.section(
  'the review list holds attempted unfinished payments only',
  async () => {
    const card = await h.seed('GH');
    const untouched = await h.seed('GH');
    const phone = await h.seed('KE');
    const finished = await h.seed('GH');
    // Journalled but never claimed: nothing was sent, so there is nothing to review.
    const reserved = await h.seed('GH');
    await composition.ledger.reserve(
      reserved,
      'stripe',
      stripeCustody.merchant,
    );
    await school.start(reachOf(card), card.paymentId);
    await school.start(reachOf(phone), phone.paymentId, '254700000000');
    await school.start(reachOf(finished), finished.paymentId);
    await h.db.query(
      `UPDATE public.subscription_payments SET status='completed' WHERE tenant_id=$1 AND id=$2`,
      [finished.tenantId, finished.paymentId],
    );
    const ids = await listed();
    assert.deepEqual(ids, [card.paymentId, phone.paymentId]);
    assert.ok(!ids.includes(untouched.paymentId));
    const [first] = (await review.list('operator-1', {})).items;
    assert.equal(first.tenant_id, card.tenantId);
    assert.equal(first.school_id, card.schoolId);
    assert.equal(first.status, 'pending');
    const page = await review.list('operator-1', { limit: 1 });
    assert.equal(
      await refusal(() =>
        review.list('operator-2', { cursor: page.next_cursor }),
      ),
      'PAGE.CURSOR.INVALID',
    );
  },
);

await h.section(
  'a school lists its bill and publishes the quote it pays',
  async () => {
    const other = await h.seed('GH');
    const seeded = await h.seed('GH');
    // Drop the seeded quote's reservation from view: a second, unquoted invoice.
    const invoice = await h.db.query(
      `INSERT INTO public.subscription_invoices
       (id, tenant_id, invoice_number, amount, total_amount, currency,
        billing_period_start, billing_period_end, due_date, status)
     VALUES (gen_random_uuid(), $1, 'INV-BILL-1', 75.5, 75.5, 'USD',
       '2027-02-01', '2027-02-28', '2027-03-15', 'pending') RETURNING id`,
      [seeded.tenantId],
    );
    const invoiceId = invoice.rows[0].id;
    const listed = (await school.bills(reachOf(seeded))).items;
    const bill = listed.find((item) => item.invoice_id === invoiceId);
    assert.equal(bill.due_minor, '7550');
    assert.equal(bill.payment_id, null);
    assert.equal(
      await refusal(() =>
        school.publishQuote(
          reachOf(seeded, { organizationIds: [other.schoolId] }),
          seeded.schoolId,
          invoiceId,
        ),
      ),
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
    assert.equal(
      await refusal(() =>
        school.publishQuote(reachOf(seeded), seeded.schoolId, other.invoiceId),
      ),
      'PLATFORM_PAYMENT_NOT_FOUND',
    );
    const first = await school.publishQuote(
      reachOf(seeded),
      seeded.schoolId,
      invoiceId,
    );
    assert.equal(first.status, 'not_started');
    assert.equal(first.amount_minor, '7550');
    const again = await school.publishQuote(
      reachOf(seeded),
      seeded.schoolId,
      invoiceId,
    );
    assert.equal(again.payment_id, first.payment_id);
    const after = (await school.bills(reachOf(seeded))).items;
    assert.equal(
      after.find((item) => item.invoice_id === invoiceId).payment_id,
      first.payment_id,
    );
    assert.equal(
      (await school.start(reachOf(seeded), first.payment_id)).status,
      'pending',
    );
  },
);

const FIRST = '10000000-0000-4000-8000-0000000000a1';
const SECOND = '10000000-0000-4000-8000-0000000000a2';
for (const id of [FIRST, SECOND])
  await h.db.query(
    `INSERT INTO public.users (id, email, first_name, last_name)
     VALUES ($1, $2, 'Op', 'Test') ON CONFLICT DO NOTHING`,
    [id, `${id}@example.test`],
  );
const openInvoice = async (scope, total = 100) =>
  (
    await h.db.query(
      `INSERT INTO public.subscription_invoices
         (id, tenant_id, invoice_number, amount, total_amount, currency,
          billing_period_start, billing_period_end, due_date, status)
       VALUES (gen_random_uuid(), $1, 'INV-X-' || gen_random_uuid(), $2, $2, 'USD',
         '2027-03-01', '2027-03-31', '2027-04-15', 'pending') RETURNING id`,
      [scope.tenantId, total],
    )
  ).rows[0].id;
const rows = async (sql, values) => (await h.db.query(sql, values)).rows;
const invoiceStatus = async (id) =>
  (
    await rows(`SELECT status FROM public.subscription_invoices WHERE id=$1`, [
      id,
    ])
  )[0].status;
const paymentStatus = async (id) =>
  (
    await rows(`SELECT status FROM public.subscription_payments WHERE id=$1`, [
      id,
    ])
  )[0].status;
const audits = async (paymentId) =>
  (
    await rows(
      `SELECT action FROM public.audit_logs WHERE resource_id=$1 ORDER BY created_at, action`,
      [paymentId],
    )
  ).map((row) => row.action);
/** A card success that arrives after its invoice was paid another way. */
const held = async () => {
  const scope = await h.seed('GH');
  await school.start(reachOf(scope), scope.paymentId);
  await h.db.query(
    `INSERT INTO public.subscription_payments
       (tenant_id, invoice_id, amount, currency, payment_method, payment_reference, status)
     VALUES ($1, $2, 100, 'USD', 'bank_transfer', 'manual-' || gen_random_uuid(), 'completed')`,
    [scope.tenantId, scope.invoiceId],
  );
  await composition.ledger.append(scope, {
    status: 'paid',
    eventId: `evt-${scope.paymentId}`,
    fingerprint: 'f'.repeat(64),
  });
  return scope;
};
const item = async (paymentId) => {
  let cursor;
  do {
    const page = await review.list(FIRST, { limit: 100, cursor });
    const found = page.items.find((entry) => entry.payment_id === paymentId);
    if (found) return found;
    cursor = page.next_cursor;
  } while (cursor);
  return undefined;
};

await h.section('a held payment is applied by two operators once', async () => {
  const scope = await held();
  const target = await openInvoice(scope);
  const wrong = await openInvoice(scope, 99);
  const listedItem = await item(scope.paymentId);
  assert.equal(listedItem.held.offer, 'apply');
  assert.deepEqual(
    listedItem.held.invoices.map((i) => i.invoice_id),
    [target],
  );
  const draft = (invoiceId) =>
    exits.draft(FIRST, scope.paymentId, {
      exit: 'apply',
      invoice_id: invoiceId,
      reason: 'paid twice',
    });
  assert.equal(
    await refusal(() => draft(wrong)),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  const { exit_id } = await draft(target);
  assert.equal(
    await refusal(() => exits.approve(FIRST.toUpperCase(), exit_id)),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  assert.equal(await invoiceStatus(target), 'pending');
  await exits.approve(SECOND, exit_id);
  assert.equal(await invoiceStatus(target), 'paid');
  assert.equal(await paymentStatus(scope.paymentId), 'failed');
  const applied = await rows(
    `SELECT amount::text AS amount, status FROM public.subscription_payments WHERE invoice_id=$1`,
    [target],
  );
  assert.deepEqual(applied, [{ amount: '100.00', status: 'completed' }]);
  assert.deepEqual(await audits(scope.paymentId), [
    'platform.payment.held_exit.draft',
    'platform.payment.held_exit.approve',
  ]);
  assert.deepEqual(dropped.slice(-1), [scope.tenantId]);
  assert.equal(await item(scope.paymentId), undefined);
  assert.equal(
    await refusal(() => exits.approve(SECOND, exit_id)),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  assert.equal(
    await refusal(() => draft(target)),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
});

await h.section('a held payment is never applied to a plan checkout', async () => {
  const scope = await held();
  const checkout = await openInvoice(scope);
  await h.db.query(
    `UPDATE public.subscription_invoices SET line_items=$2::jsonb WHERE id=$1`,
    [checkout, JSON.stringify([{ checkout_kind: 'plan_upgrade_v1' }])],
  );
  const listed = (await item(scope.paymentId)).held;
  assert.deepEqual(listed.invoices, []);
  assert.equal(
    await refusal(() =>
      exits.draft(FIRST, scope.paymentId, {
        exit: 'apply',
        invoice_id: checkout,
        reason: 'plan',
      }),
    ),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  assert.equal(await invoiceStatus(checkout), 'pending');
});

await h.section('return owed settles nothing and stays listed', async () => {
  const scope = await held();
  const target = await openInvoice(scope);
  const older = await exits.draft(FIRST, scope.paymentId, {
    exit: 'apply',
    invoice_id: target,
    reason: 'first',
  });
  const newer = await exits.draft(SECOND, scope.paymentId, {
    exit: 'return_owed',
    reason: 'give it back',
  });
  assert.equal(
    await refusal(() => exits.approve(SECOND, older.exit_id)),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  assert.equal(
    await refusal(() => exits.recordReturn(FIRST, newer.exit_id, 're_early')),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  await exits.approve(FIRST, newer.exit_id);
  assert.equal(await paymentStatus(scope.paymentId), 'refund_required');
  assert.equal(await invoiceStatus(target), 'pending');
  assert.equal((await item(scope.paymentId)).held.exit.exit, 'return_owed');
  await exits.recordReturn(FIRST, newer.exit_id, 're_test_1');
  assert.equal(
    (await item(scope.paymentId)).held.exit.provider_return_ref,
    're_test_1',
  );
  assert.equal(
    await refusal(() => exits.recordReturn(FIRST, newer.exit_id, 're_test_2')),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
});

await h.section('an unheld or unequal payment is not applied', async () => {
  const fresh = await h.seed('GH');
  await school.start(reachOf(fresh), fresh.paymentId);
  assert.equal(
    await refusal(() =>
      exits.draft(FIRST, fresh.paymentId, { exit: 'return_owed', reason: 'x' }),
    ),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  await composition.ledger.append(fresh, {
    status: 'indeterminate',
    reportedStatus: 'paid',
    mismatch: 'amount_mismatch',
    eventId: `evt-${fresh.paymentId}`,
    fingerprint: 'a'.repeat(64),
  });
  const target = await openInvoice(fresh);
  assert.equal((await item(fresh.paymentId)).held.offer, 'return_only');
  assert.equal(
    await refusal(() =>
      exits.draft(FIRST, fresh.paymentId, {
        exit: 'apply',
        invoice_id: target,
        reason: 'x',
      }),
    ),
    'PLATFORM_PAYMENT_EXIT_REFUSED',
  );
  assert.equal(
    await refusal(() =>
      exits.draft(FIRST, '99999999-9999-4999-8999-999999999999', {
        exit: 'return_owed',
        reason: 'x',
      }),
    ),
    'PLATFORM_PAYMENT_NOT_FOUND',
  );
});

await h.section('the re-drive offers paid unsettled rows only', async () => {
  const report = (scope) =>
    composition.ledger.append(scope, {
      status: 'paid',
      eventId: `evt-redrive-${scope.paymentId}`,
      fingerprint: 'b'.repeat(64),
    });
  const paid = await h.seed('GH');
  const unpaid = await h.seed('GH');
  const done = await h.seed('GH');
  for (const scope of [paid, unpaid, done])
    await school.start(reachOf(scope), scope.paymentId);
  const late = await h.seed('GH');
  await school.start(reachOf(late), late.paymentId);
  // A terminal failure releases the attempt; the paid report is a late success.
  await composition.ledger.append(late, {
    status: 'failed',
    eventId: `evt-fail-${late.paymentId}`,
    fingerprint: 'a'.repeat(64),
  });
  await report(late);
  await report(paid);
  await report(done);
  await h.db.query(
    `UPDATE public.subscription_payments SET status='completed' WHERE id=$1`,
    [done.paymentId],
  );
  const kept = await held();
  offered.length = 0;
  await new PlatformPaymentRedrive(composition).run();
  assert.ok(offered.includes(paid.paymentId));
  for (const other of [unpaid, done, kept, late])
    assert.ok(!offered.includes(other.paymentId));
});

process.stdout.write(JSON.stringify(h.report));
await h.db.close();
