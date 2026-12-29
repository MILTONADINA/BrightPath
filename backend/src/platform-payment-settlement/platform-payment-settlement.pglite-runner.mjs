// Settlement of a platform-paid payment onto its invoice, on the whole committed
// migration chain, for platform-payment-settlement.repo-contract.test.ts.
// Prints one JSON report of section name to "ok" or the failure.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import {
  harness,
  mpesaCustody,
  stripeCustody,
} from '../platform-payments/platform-payment-money.pglite-harness.mjs';

const require = createRequire(import.meta.url);
const {
  PlatformPaymentSettlementBinding,
} = require('./platform-payment-settlement.binding.ts');

// A platform settlement must not depend on the school-side Stripe key (S-9).
delete process.env.STRIPE_SECRET_KEY;

const h = await harness();
const { section, seed, row } = h;
const PHONE = '254700000000';

/** The order in which transactions committed and caches were dropped. */
let log = [];
let cacheDown = false;
const prisma = {
  $transaction: async (body) => {
    const value = await h.prisma.$transaction(body);
    log.push('commit');
    return value;
  },
};
const cache = {
  invalidateTenantCache: async (tenantId) => {
    log.push(`invalidate:${tenantId}`);
    if (cacheDown) throw new Error('cache down');
  },
};
const binding = new PlatformPaymentSettlementBinding(prisma, cache);
const {
  appliedState,
  lockPaidAttempt,
  takeProviderReference,
} = require('./platform-payment-settlement.queries.ts');
const {
  reconcileStripeSubscriptionInTransaction,
} = require('../finance/stripe-settlement.queries.ts');

/** A settlement then fails after the reference and payment were changed. */
const refuseInvoiceWrites = async () => {
  await h.db.exec(`
    CREATE FUNCTION public.test_refuse_invoice() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test refusal'; END $$;
    CREATE TRIGGER test_refuse_invoice BEFORE UPDATE
      ON public.subscription_invoices
      FOR EACH ROW EXECUTE FUNCTION public.test_refuse_invoice();
  `);
  return () => h.db.exec(`DROP FUNCTION public.test_refuse_invoice() CASCADE`);
};
const invoiceOf = async (scope) =>
  (
    await h.db.query(
      `SELECT status, paid_at::text AS paid_at FROM public.subscription_invoices WHERE tenant_id=$1 AND id=$2`,
      [scope.tenantId, scope.invoiceId],
    )
  ).rows[0];
const completedOn = async (scope) =>
  (
    await h.db.query(
      `SELECT amount::text AS amount, currency, payment_reference FROM public.subscription_payments
       WHERE tenant_id=$1 AND invoice_id=$2 AND status='completed'`,
      [scope.tenantId, scope.invoiceId],
    )
  ).rows;
const journal = async (scope) =>
  (
    await h.db.query(
      `SELECT entry FROM public.platform_payment_journal WHERE tenant_id=$1 AND school_id=$2 AND payment_id=$3 ORDER BY sequence`,
      [scope.tenantId, scope.schoolId, scope.paymentId],
    )
  ).rows.map((r) => r.entry);
const ownerOf = ({ tenantId, schoolId, paymentId }) => ({
  tenantId,
  schoolId,
  paymentId,
});
const marker = (scope) => `platform-dispatched:${scope.paymentId}`;
const stillOwed = async (scope, name) => {
  assert.deepEqual(
    await row(scope),
    { status: 'pending', payment_reference: marker(scope) },
    name,
  );
  assert.deepEqual(await invoiceOf(scope), {
    status: 'pending',
    paid_at: null,
  });
};
/** One invoice movement: one completed payment for exactly the quoted money. */
const paidOnce = async (scope, reference, currency = 'USD') => {
  assert.deepEqual(await completedOn(scope), [
    { amount: '100.00', currency, payment_reference: reference },
  ]);
  const invoice = await invoiceOf(scope);
  assert.equal(invoice.status, 'paid');
  return invoice.paid_at;
};

/** A contradiction fact on this payment's journal, as the database records it. */
const contradict = (scope) =>
  h.db.query(
    `INSERT INTO public.platform_payment_journal
       (tenant_id,school_id,payment_id,sequence,provider,merchant,entry)
     SELECT $1::uuid,$2::uuid,$3::uuid,
       (SELECT max(sequence)+1 FROM public.platform_payment_journal
         WHERE tenant_id=$1::uuid AND school_id=$2::uuid AND payment_id=$3::uuid),
       'stripe',$4,'{"kind":"contradicted","actor":"provider","at":"2026-12-22T12:00:00Z","eventId":"e","fingerprint":"f"}'::jsonb`,
    [scope.tenantId, scope.schoolId, scope.paymentId, stripeCustody.merchant],
  );

/** A collected card intent the provider now reports as succeeded. */
const card = async (port = binding, paid = {}) => {
  const scope = await seed();
  const transport = h.stripeStub();
  const { service, initiation } = h.stripeService(transport, port);
  await service.collect(scope, 'stripe');
  const secret = await initiation.checkout(scope);
  const intent = h.intents.get(secret.payment_intent_id);
  Object.assign(intent, {
    status: 'succeeded',
    amount_received: 10000,
    ...paid,
  });
  return { scope, service, transport, intent };
};
const webhook = (service, intent, eventId) => {
  const raw = Buffer.from(
    JSON.stringify({
      id: eventId,
      type: 'payment_intent.succeeded',
      livemode: false,
      data: { object: intent },
    }),
  );
  const stamp = h.clock.at.getTime() / 1000;
  const digest = createHmac('sha256', stripeCustody.webhookSecret)
    .update(`${stamp}.`)
    .update(raw)
    .digest('hex');
  return service.callback('stripe', raw, `t=${stamp},v1=${digest}`);
};
/** An accepted M-Pesa prompt, with the callback Daraja would send for it. */
const prompt = async (port = binding) => {
  const scope = await seed('KE');
  const transport = h.mpesaStub();
  const service = h.mpesaService(transport, port);
  const sent = await service.collect(scope, 'mpesa', PHONE);
  const correlation = new URL(transport.callbackUrl).searchParams.get(
    'correlation',
  );
  const callback = () =>
    service.callback(
      'mpesa',
      Buffer.from(
        JSON.stringify({
          Body: {
            stkCallback: {
              CheckoutRequestID: sent.binding.providerRef,
              MerchantRequestID: sent.binding.merchantRequestId,
              ResultCode: 0,
              CallbackMetadata: { Item: [{ Name: 'Amount', Value: 100 }] },
            },
          },
        }),
      ),
      mpesaCustody.callbackSecret,
      correlation,
    );
  return { scope, service, transport, callback, ref: sent.binding.providerRef };
};

try {
  await section(
    'AC2 a card reconcile puts the quoted money on the invoice',
    async () => {
      const { scope, service, intent } = await card();
      const paid = await service.reconcile(scope, 'stripe');
      assert.deepEqual([paid.status, paid.settlement], ['paid', 'settled']);
      assert.deepEqual(await row(scope), {
        status: 'completed',
        payment_reference: intent.id,
      });
      await paidOnce(scope, intent.id);
    },
  );
  await section(
    'AC2 an M-Pesa reconcile puts the quoted money on the invoice',
    async () => {
      const { scope, service, ref } = await prompt();
      const paid = await service.reconcile(scope, 'mpesa');
      assert.deepEqual([paid.status, paid.settlement], ['paid', 'settled']);
      await paidOnce(scope, ref, 'KES');
    },
  );
  for (const order of [
    ['reconcile', 'callback', 'callback'],
    ['callback', 'callback', 'reconcile'],
    ['both at once'],
  ]) {
    await section(`AC3 card ${order.join(', ')}: settled once`, async () => {
      const { scope, service, intent } = await card();
      const run = {
        reconcile: () => service.reconcile(scope, 'stripe'),
        callback: () => webhook(service, intent, `evt_once_${intent.id}`),
      };
      let first;
      for (const step of order) {
        const rows =
          step === 'both at once'
            ? await Promise.all([run.reconcile(), run.callback()])
            : [await run[step]()];
        for (const paid of rows) assert.equal(paid.status, 'paid', step);
        first ??= await paidOnce(scope, intent.id);
        assert.equal(await paidOnce(scope, intent.id), first, step);
      }
      assert.equal(
        (await service.reconcile(scope, 'stripe')).settlement,
        'settled',
      );
    });
    await section(`AC3 M-Pesa ${order.join(', ')}: settled once`, async () => {
      const { scope, service, callback, ref } = await prompt();
      const run = {
        reconcile: () => service.reconcile(scope, 'mpesa'),
        callback,
      };
      let first;
      for (const step of order) {
        const rows =
          step === 'both at once'
            ? await Promise.all([run.reconcile(), run.callback()])
            : [await run[step]()];
        for (const paid of rows) assert.equal(paid.status, 'paid', step);
        first ??= await paidOnce(scope, ref, 'KES');
        assert.equal(await paidOnce(scope, ref, 'KES'), first, step);
      }
    });
  }
  await section(
    'AC3 a crash between journal and settlement is settled by a later read',
    async () => {
      // The journal reads paid with no binding wired: nothing on the invoice.
      const { scope, service, intent, transport } = await card(undefined);
      const unbound = h.stripeService(transport).service;
      const left = await unbound.reconcile(scope, 'stripe');
      assert.deepEqual([left.status, left.settlement], ['paid', 'unsettled']);
      await stillOwed(scope, 'unwired');
      assert.equal(
        (await service.reconcile(scope, 'stripe')).settlement,
        'settled',
      );
      await paidOnce(scope, intent.id);
    },
  );
  await section(
    'S-4 a settlement that fails part way changes nothing and is retried',
    async () => {
      const { scope, service, intent } = await card();
      const restore = await refuseInvoiceWrites();
      try {
        const failed = await service.reconcile(scope, 'stripe');
        assert.deepEqual(
          [failed.status, failed.settlement],
          ['paid', 'unsettled'],
        );
        // The reference had been changed inside the rolled-back transaction.
        await stillOwed(scope, 'rolled back');
      } finally {
        await restore();
      }
      // A live-mode school key is not the platform's sandbox custody either.
      const live = await card();
      process.env.STRIPE_SECRET_KEY = ['sk', 'live', 'fixture'].join('_');
      try {
        const read = await live.service.reconcile(live.scope, 'stripe');
        assert.equal(read.settlement, 'unsettled');
        await stillOwed(live.scope, 'live-mode key');
      } finally {
        process.env.STRIPE_SECRET_KEY = KEY;
      }
      assert.equal(
        (await service.reconcile(scope, 'stripe')).settlement,
        'settled',
      );
      await paidOnce(scope, intent.id);
    },
  );
  await section(
    'S-9 a card payment settles whatever the school-side Stripe key says',
    async () => {
      for (const key of [undefined, ['sk', 'live', 'fixture'].join('_')]) {
        if (key) process.env.STRIPE_SECRET_KEY = key;
        try {
          const { scope, service, intent } = await card();
          const paid = await service.reconcile(scope, 'stripe');
          assert.equal(paid.settlement, 'settled', key ?? 'no key');
          await paidOnce(scope, intent.id);
          // A school-finance caller supplies no mode and is still checked.
          await assert.rejects(
            h.prisma.$transaction((tx) =>
              reconcileStripeSubscriptionInTransaction(tx, {
                tenant_id: scope.tenantId,
                payment_reference: intent.id,
                provider_source: 'platform',
                provider_livemode: false,
              }),
            ),
            /provenance/,
          );
        } finally {
          delete process.env.STRIPE_SECRET_KEY;
        }
      }
    },
  );
  await section('AC4 a held or given-up attempt is never settled', async () => {
    for (const [name, override, status] of [
      ['another amount', { amount: 9000, amount_received: 9000 }],
      ['part capture', { amount_received: 9000 }],
    ]) {
      const held = await card(binding, override);
      const read = await held.service.reconcile(held.scope, 'stripe');
      assert.equal(read.status, status ?? 'indeterminate', name);
      assert.equal(read.settlement, undefined, name);
      assert.equal(
        await binding.settle(ownerOf(held.scope)),
        'unsettled',
        name,
      );
      await stillOwed(held.scope, name);
    }
    // A success after the operator released a lost prompt.
    const late = await seed('KE');
    const lost = h.mpesaService(h.mpesaStub({ loseStk: true }), binding);
    await assert.rejects(lost.collect(late, 'mpesa', PHONE));
    h.clock.at = new Date('2026-12-23T13:00:00Z');
    await lost.retireStranded(late, 'mpesa', {
      actorId: 'operator-1',
      evidence: 'none',
    });
    await h.ledger.bind(
      late,
      { providerRef: 'ck-late', merchantRequestId: 'm-late' },
      'callback',
    );
    const reported = await lost.reconcile(late, 'mpesa');
    assert.equal(reported.status, 'quarantined');
    assert.equal(reported.settlement, undefined);
    assert.equal(await binding.settle(ownerOf(late)), 'unsettled');
    assert.deepEqual(await completedOn(late), []);
    assert.equal((await row(late)).status, 'failed');
    // Nothing is read as money before the provider says paid.
    const open = await card(binding, { status: 'processing' });
    assert.equal(await binding.settle(ownerOf(open.scope)), 'unsettled');
    await stillOwed(open.scope, 'not yet paid');
  });
  await section('AC4 a paid attempt is refused every release', async () => {
    const taken = [await card(), await prompt()];
    for (const [index, attempt] of taken.entries()) {
      const provider = index ? 'mpesa' : 'stripe';
      // Paid in the journal, not yet on the invoice.
      const unbound = index
        ? h.mpesaService(attempt.transport)
        : h.stripeService(attempt.transport).service;
      const paid = await unbound.reconcile(attempt.scope, provider);
      assert.equal(paid.status, 'paid');
      const before = await row(attempt.scope);
      for (const reason of [
        'never_dispatched',
        'not_sent',
        'rejected',
        'stale_quote',
        'terminal_failure',
        'operator_no_intent',
        'cancelled',
      ])
        await assert.rejects(
          h.ledger.release(attempt.scope, reason, {
            actorId: 'operator-1',
            evidence: 'none',
          }),
          (error) => error.code === 'PLATFORM_PAYMENT_RELEASE_REFUSED',
          `${provider} ${reason}`,
        );
      assert.deepEqual(await row(attempt.scope), before, provider);
      assert.equal(
        await binding.settle(ownerOf(attempt.scope)),
        'settled',
        provider,
      );
    }
  });
  await section('AC4 a contradicted success is never settled', async () => {
    const { scope, transport } = await card();
    await h.stripeService(transport).service.reconcile(scope, 'stripe');
    await contradict(scope);
    assert.equal(await binding.settle(ownerOf(scope)), 'unsettled');
    await stillOwed(scope, 'contradicted');
  });
  await section('AC4 never across a tenant or a school', async () => {
    const { scope, transport } = await card();
    await h.stripeService(transport).service.reconcile(scope, 'stripe');
    const other = await h.tenant();
    for (const [name, wrong] of [
      ['tenant', { tenantId: other.tenantId }],
      ['school', { schoolId: other.schoolId }],
    ]) {
      assert.equal(
        await binding.settle({ ...ownerOf(scope), ...wrong }),
        'unsettled',
        name,
      );
      await stillOwed(scope, name);
    }
    assert.equal(await binding.settle(ownerOf(scope)), 'settled');
    // Settled once, a wrong scope still learns nothing.
    assert.equal(
      await binding.settle({ ...ownerOf(scope), schoolId: other.schoolId }),
      'unsettled',
    );
  });
  await section(
    'AC4 a payment is never settled from another payment of the same school',
    async () => {
      const owner = await h.tenant();
      const transport = h.stripeStub();
      // No settlement wired: each paid attempt waits, unapplied.
      const { service, initiation } = h.stripeService(transport);
      const collected = async () => {
        const scope = await h.platform(await h.invoice('GH', owner));
        await service.collect(scope, 'stripe');
        const secret = await initiation.checkout(scope);
        return { scope, intent: h.intents.get(secret.payment_intent_id) };
      };
      const succeed = async ({ scope, intent }) => {
        Object.assign(intent, {
          status: 'succeeded',
          amount_received: 10000,
        });
        const read = await service.reconcile(scope, 'stripe');
        assert.equal(read.status, 'paid');
      };
      const first = await collected();
      const second = await collected();
      await succeed(first);
      // The other payment's success is not this one's.
      assert.equal(await binding.settle(ownerOf(second.scope)), 'unsettled');
      await stillOwed(second.scope, 'its own success is missing');
      await stillOwed(first.scope, 'untouched');

      await succeed(second);
      const lock = ({ scope }) =>
        h.prisma.$transaction((tx) => lockPaidAttempt(tx, ownerOf(scope)));
      for (const attempt of [first, second])
        assert.equal((await lock(attempt)).reference, attempt.intent.id);

      // A contradiction holds only the payment it names.
      await contradict(first.scope);
      assert.equal(await binding.settle(ownerOf(second.scope)), 'settled');
      await paidOnce(second.scope, second.intent.id);
      await stillOwed(first.scope, 'contradicted');
      // A settled neighbour is not read as this payment's state.
      assert.equal(
        await h.prisma.$transaction((tx) =>
          appliedState(tx, ownerOf(first.scope)),
        ),
        'unsettled',
      );
    },
  );
  await section(
    'AC4 a late success on a given-up attempt never reaches the next payment',
    async () => {
      const bill = await h.invoice('GH');
      const transport = h.stripeStub();
      const { service, initiation } = h.stripeService(transport);
      const collected = async () => {
        const scope = await h.platform(bill);
        await service.collect(scope, 'stripe');
        const secret = await initiation.checkout(scope);
        return { scope, intent: h.intents.get(secret.payment_intent_id) };
      };
      const report = ({ scope, intent }, status, received) => {
        Object.assign(intent, { status, amount_received: received });
        return service.reconcile(scope, 'stripe');
      };
      const given = await collected();
      assert.equal((await report(given, 'canceled', 0)).status, 'failed');
      const late = await report(given, 'succeeded', 10000);
      assert.equal(late.status, 'quarantined');
      const next = await collected();
      assert.equal((await report(next, 'succeeded', 10000)).status, 'paid');
      assert.equal(await binding.settle(ownerOf(next.scope)), 'settled');
      await paidOnce(next.scope, next.intent.id);
      assert.equal((await row(given.scope)).status, 'failed');
    },
  );
  await section(
    'AC2 the reference is taken only from the marker of this payment',
    async () => {
      const { scope, transport } = await card();
      await h.stripeService(transport).service.reconcile(scope, 'stripe');
      const other = await h.tenant();
      // The lock itself names tenant, school and the dispatch marker.
      const lock = (owner) =>
        h.prisma.$transaction((tx) => lockPaidAttempt(tx, owner));
      assert.equal((await lock(ownerOf(scope))).amount_minor, '10000');
      for (const wrong of [
        { tenantId: other.tenantId },
        { schoolId: other.schoolId },
      ])
        assert.equal(await lock({ ...ownerOf(scope), ...wrong }), undefined);
      const take = (owner) =>
        h.prisma.$transaction((tx) =>
          takeProviderReference(tx, owner, 'pi_elsewhere'),
        );
      await assert.rejects(
        take({ ...ownerOf(scope), tenantId: other.tenantId }),
        /was not claimed/,
      );
      const set = (change) =>
        h.db.query(
          `UPDATE public.subscription_payments SET ${change} WHERE id=$1`,
          [scope.paymentId],
        );
      await set(`payment_reference='ck-finance'`);
      assert.equal(await lock(ownerOf(scope)), undefined);
      await assert.rejects(take(ownerOf(scope)), /was not claimed/);
      await set(`payment_reference='${marker(scope)}', status='failed'`);
      await assert.rejects(take(ownerOf(scope)), /was not claimed/);
      assert.equal((await row(scope)).payment_reference, marker(scope));
      // Settled, the row answers only its own tenant.
      const done = await card();
      await done.service.reconcile(done.scope, 'stripe');
      const read = (owner) =>
        h.prisma.$transaction((tx) => appliedState(tx, owner));
      assert.equal(await read(ownerOf(done.scope)), 'settled');
      assert.equal(
        await read({ ...ownerOf(done.scope), tenantId: other.tenantId }),
        'unsettled',
      );
    },
  );
  await section(
    'S-6 a row another path completed is never written again',
    async () => {
      const { scope, transport } = await card();
      await h.stripeService(transport).service.reconcile(scope, 'stripe');
      await h.db.query(
        `UPDATE public.subscription_payments SET status='completed' WHERE id=$1`,
        [scope.paymentId],
      );
      log = [];
      assert.equal(await binding.settle(ownerOf(scope)), 'unsettled');
      assert.deepEqual(await row(scope), {
        status: 'completed',
        payment_reference: marker(scope),
      });
      assert.deepEqual(log, ['commit']);
    },
  );
  await section(
    'S-7 money for an invoice already paid is held for refund, not applied',
    async () => {
      const { scope, transport, service, intent } = await card();
      await h.stripeService(transport).service.reconcile(scope, 'stripe');
      await h.completed(scope, 100);
      log = [];
      const late = await service.reconcile(scope, 'stripe');
      assert.equal(late.settlement, 'refund_required');
      assert.deepEqual(await row(scope), {
        status: 'refund_required',
        payment_reference: intent.id,
      });
      assert.equal((await completedOn(scope)).length, 1);
      assert.equal(
        (await service.reconcile(scope, 'stripe')).settlement,
        'refund_required',
      );
      assert.equal(log[1], `invalidate:${scope.tenantId}`);
    },
  );
  await section(
    'AC5 the tenant cache is dropped after the commit and only then',
    async () => {
      const { scope, service } = await card();
      log = [];
      await service.reconcile(scope, 'stripe');
      assert.deepEqual(log, ['commit', `invalidate:${scope.tenantId}`]);
      // Nothing was written, so nothing is dropped.
      const open = await card(binding, { status: 'processing' });
      log = [];
      await binding.settle(ownerOf(open.scope));
      assert.deepEqual(log, ['commit']);
      // A rolled-back settlement drops nothing and commits nothing.
      const failing = await card();
      const restore = await refuseInvoiceWrites();
      try {
        log = [];
        await failing.service.reconcile(failing.scope, 'stripe');
        assert.deepEqual(log, []);
      } finally {
        await restore();
      }
      // A cache that is down does not undo or hide a settlement.
      cacheDown = true;
      try {
        const done = await failing.service.reconcile(failing.scope, 'stripe');
        assert.equal(done.settlement, 'settled');
      } finally {
        cacheDown = false;
      }
    },
  );
  await section(
    'after settlement a late callback and a reconcile change no money',
    async () => {
      const paid = await card();
      await paid.service.reconcile(paid.scope, 'stripe');
      const at = await paidOnce(paid.scope, paid.intent.id);
      const late = await webhook(paid.service, paid.intent, 'evt_after');
      assert.deepEqual([late.status, late.settlement], ['paid', 'settled']);
      const again = await paid.service.reconcile(paid.scope, 'stripe');
      assert.deepEqual([again.status, again.settlement], ['paid', 'settled']);
      assert.equal(await paidOnce(paid.scope, paid.intent.id), at);
      const operator = { actorId: 'operator-1', evidence: 'none' };
      await assert.rejects(
        paid.service.retireStranded(paid.scope, 'stripe', operator),
        /PLATFORM_PAYMENT_RELEASE_REFUSED/,
      );
      await assert.rejects(
        paid.service.collect(paid.scope, 'stripe'),
        /PLATFORM_PAYMENT_NOT_FOUND/,
      );
      await assert.rejects(
        h.quotes.reserve(paid.scope),
        /PLATFORM_PAYMENT_NOT_FOUND/,
      );

      const phone = await prompt();
      await phone.service.reconcile(phone.scope, 'mpesa');
      const when = await paidOnce(phone.scope, phone.ref, 'KES');
      h.clock.at = new Date('2026-12-23T13:00:00Z');
      assert.equal((await phone.callback()).settlement, 'settled');
      assert.equal(
        (await phone.service.reconcile(phone.scope, 'mpesa')).settlement,
        'settled',
      );
      await assert.rejects(
        phone.service.retireStranded(phone.scope, 'mpesa', operator),
        /PLATFORM_PAYMENT_RELEASE_REFUSED/,
      );
      assert.equal(await paidOnce(phone.scope, phone.ref, 'KES'), when);
      assert.ok(
        !(await journal(phone.scope)).some((e) => e.kind === 'released'),
      );
    },
  );
} finally {
  await h.db.close();
}
process.stdout.write(JSON.stringify(h.report));
