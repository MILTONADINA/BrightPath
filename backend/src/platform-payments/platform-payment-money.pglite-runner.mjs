// Money flows of the platform path on the whole committed migration chain, for
// platform-payment-money.repo-contract.test.ts. Prints one JSON report of
// section name to "ok" or the failure.
import assert from 'node:assert/strict';
import {
  harness,
  require,
  stripeCustody,
} from './platform-payment-money.pglite-harness.mjs';

const h = await harness();
const { section, seed, row, kinds, financeReserve } = h;

try {
  await section(
    'the finance cleanup never fails a payable platform intent',
    async () => {
      const scope = await seed();
      const transport = h.stripeStub();
      const { service, initiation } = h.stripeService(transport);
      await service.collect(scope, 'stripe');
      const secret = await initiation.checkout(scope);
      assert.deepEqual(await h.cleanup(), []);
      assert.equal((await row(scope)).status, 'pending');
      const again = await financeReserve(scope, 'stripe');
      assert.deepEqual(
        [again.outcome, again.payment_id],
        ['recover', scope.paymentId],
      );
      Object.assign(h.intents.get(secret.payment_intent_id), {
        status: 'succeeded',
        amount_received: 10000,
      });
      assert.equal((await service.reconcile(scope, 'stripe')).status, 'paid');
      await h.cleanup();
      // Paid in the journal and not failed on the row: they agree.
      assert.equal((await row(scope)).status, 'pending');
      assert.equal(transport.posts, 1);
    },
  );
  const PHONE = '0712345678';
  const pendingRows = async (scope) =>
    (
      await h.db.query(
        `SELECT count(*)::int AS n FROM public.subscription_payments WHERE tenant_id=$1 AND invoice_id=$2 AND status='pending'`,
        [scope.tenantId, scope.invoiceId],
      )
    ).rows[0].n;
  /** The released reservation is retired and the invoice is collected again. */
  const paidAgain = async (scope, collect) => {
    assert.equal((await row(scope)).status, 'failed');
    assert.equal(await pendingRows(scope), 0);
    const retry = await h.platform(scope);
    await collect(retry);
    assert.ok((await kinds(retry)).includes('bound'));
  };
  const released = async (name, { over, mend, code, reason, sends }) => {
    await section(name, async () => {
      const scope = await seed('KE');
      const transport = h.mpesaStub(over);
      const service = h.mpesaService(transport);
      await assert.rejects(
        service.collect(scope, 'mpesa', PHONE),
        (error) => error.code === code,
      );
      assert.equal(transport.stk, sends);
      assert.deepEqual(await kinds(scope), [
        'reserved',
        'claimed',
        'dispatched',
        `released:${reason}`,
      ]);
      Object.assign(transport, mend);
      await paidAgain(scope, (retry) => service.collect(retry, 'mpesa', PHONE));
      assert.equal(transport.stk, sends + 1);
    });
  };
  await released('an M-Pesa token failure sends nothing and frees the claim', {
    over: { oauthStatus: 500 },
    mend: { oauthStatus: 200 },
    code: 'PROVIDER_REQUEST_NOT_SENT',
    reason: 'not_sent',
    sends: 0,
  });
  await released('a definitive M-Pesa rejection frees the claim', {
    over: {
      stkReply: {
        status: 200,
        body: { ResponseCode: '1', ResponseDescription: 'rejected' },
      },
    },
    mend: { stkReply: null },
    code: 'PROVIDER_REQUEST_REJECTED',
    reason: 'rejected',
    sends: 1,
  });
  await section('a definitive card rejection frees the claim', async () => {
    const scope = await seed();
    const transport = h.stripeStub({
      reject: {
        status: 400,
        body: { error: { type: 'invalid_request_error' } },
      },
    });
    const { service } = h.stripeService(transport);
    await assert.rejects(
      service.collect(scope, 'stripe'),
      (error) => error.code === 'PROVIDER_REQUEST_REJECTED',
    );
    assert.equal((await kinds(scope)).at(-1), 'released:rejected');
    transport.reject = null;
    await paidAgain(scope, (retry) => service.collect(retry, 'stripe'));
    assert.equal(transport.posts, 2);
  });
  await section('an unknown send outcome keeps the claim', async () => {
    const kenya = await seed('KE');
    const lost = h.mpesaStub({ loseStk: true });
    const mpesa = h.mpesaService(lost);
    const card = await seed();
    const unclear = h.stripeStub({
      reject: { status: 500, body: { error: { type: 'api_error' } } },
    });
    const { service } = h.stripeService(unclear);
    for (const [scope, run] of [
      [kenya, () => mpesa.collect(kenya, 'mpesa', PHONE)],
      [card, () => service.collect(card, 'stripe')],
    ]) {
      await assert.rejects(
        run(),
        (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
      );
      assert.equal((await run()).status, 'indeterminate');
      assert.equal((await row(scope)).status, 'pending');
      assert.ok(
        !(await kinds(scope)).some((kind) => kind.startsWith('released')),
      );
    }
    assert.deepEqual([lost.stk, unclear.posts], [1, 1]);
  });
  await section(
    'a terminal provider failure retires the reservation',
    async () => {
      const scope = await seed('KE');
      const transport = h.mpesaStub({ queryCode: '1032' });
      const service = h.mpesaService(transport);
      await service.collect(scope, 'mpesa', PHONE);
      assert.equal(
        (await service.reconcile(scope, 'mpesa')).status,
        'failed',
      );
      transport.queryCode = '0';
      await paidAgain(scope, (retry) => service.collect(retry, 'mpesa', PHONE));
      // Money captured after the failure is quarantined, never dropped.
      assert.equal(
        (await service.reconcile(scope, 'mpesa')).status,
        'quarantined',
      );
    },
  );
  await section('the database refuses a release without its proof', async () => {
    const bound = await seed();
    await h.stripeService(h.stripeStub()).service.collect(bound, 'stripe');
    const unclaimed = await seed();
    await h.ledger.reserve(unclaimed, 'stripe', 'acct_test1');
    for (const [scope, reason] of [
      [bound, 'not_sent'],
      [bound, 'rejected'],
      [bound, 'terminal_failure'],
      [unclaimed, 'not_sent'],
    ]) {
      await assert.rejects(
        h.ledger.release(scope, reason),
        (error) =>
          String(error.code).startsWith('PLATFORM_PAYMENT_RELEASE_REFUSED'),
      );
      assert.equal((await row(scope)).status, 'pending');
    }
  });
  await section(
    'a failed account read after the claim frees it',
    async () => {
      for (const failAccountAt of [2, 3]) {
        const scope = await seed();
        const transport = h.stripeStub({ failAccountAt });
        const { service } = h.stripeService(transport);
        await assert.rejects(
          service.collect(scope, 'stripe'),
          (error) => error.code === 'PROVIDER_REQUEST_NOT_SENT',
        );
        assert.deepEqual(
          [transport.posts, (await kinds(scope)).at(-1)],
          [0, 'released:not_sent'],
        );
        await paidAgain(scope, (retry) => service.collect(retry, 'stripe'));
        assert.equal(transport.posts, 1);
      }
    },
  );
  await section(
    'a claim left before any send is released by reconcile',
    async () => {
      const scope = await seed();
      const transport = h.stripeStub();
      const { service } = h.stripeService(transport);
      await h.ledger.reserve(scope, 'stripe', 'acct_test1');
      await h.ledger.claim(scope);
      assert.equal(
        (await service.reconcile(scope, 'stripe')).released,
        'not_sent',
      );
      await paidAgain(scope, (retry) => service.collect(retry, 'stripe'));
      assert.equal(transport.posts, 1);
    },
  );
  const OPERATOR = { actorId: 'operator-1', evidence: 'provider shows none' };
  const stranded = (error) =>
    error.code === 'PLATFORM_PAYMENT_OPERATOR_ACTION_REQUIRED';
  for (const [name, country] of [
    ['a lost card reply older than a day names the operator action', 'GH'],
    ['a lost M-Pesa reply older than a day names the operator action', 'KE'],
  ])
    await section(name, async () => {
      const scope = await seed(country);
      const kenya = country === 'KE';
      const provider = kenya ? 'mpesa' : 'stripe';
      const transport = kenya
        ? h.mpesaStub({ loseStk: true })
        : h.stripeStub({ losePost: true });
      const service = kenya
        ? h.mpesaService(transport)
        : h.stripeService(transport).service;
      const collect = () => service.collect(scope, provider, PHONE);
      const sends = () => (kenya ? transport.stk : transport.posts);
      await assert.rejects(
        collect(),
        (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
      );
      const retire = (operator = OPERATOR) =>
        service.retireStranded(scope, provider, operator);
      await assert.rejects(retire(), /PLATFORM_PAYMENT_RELEASE_REFUSED/);
      h.clock.at = new Date('2026-12-23T13:00:00Z');
      await assert.rejects(service.reconcile(scope, provider), stranded);
      await assert.rejects(collect(), stranded);
      // Age alone releases nothing.
      assert.equal((await row(scope)).status, 'pending');
      await assert.rejects(
        retire({ actorId: 'operator-1', evidence: '' }),
        /PLATFORM_PAYMENT_RELEASE_REFUSED/,
      );
      assert.equal((await retire()).released, 'operator_no_intent');
      assert.equal(sends(), 1);
      Object.assign(transport, kenya ? { loseStk: false } : { losePost: false });
      await paidAgain(scope, (retry) =>
        service.collect(retry, provider, PHONE),
      );
      assert.equal(sends(), 2);
      if (!kenya) return;
      // A late report on the given-up attempt is quarantined, never hidden.
      await h.ledger.bind(
        scope,
        { providerRef: 'ck-late', merchantRequestId: 'm-late' },
        'callback',
      );
      await h.ledger.append(scope, {
        status: 'paid',
        eventId: 'query:late',
        fingerprint: 'late',
      });
      assert.equal((await h.ledger.get(scope)).status, 'quarantined');
    });
  const {
    createStripeSubscriptionIntent,
  } = require('../finance/subscription-stripe-provider.helper.ts');
  const prompted = (error) =>
    error.code === 'PLATFORM_PAYMENT_ALREADY_PROMPTED';
  /** The school-finance path reserves and posts, with its handoff pending. */
  const financeInFlight = async (bill, provider, transport) => {
    const made = await h.financeReserve(bill, provider);
    assert.equal(made.outcome, 'reserved');
    const scope = h.scopeFor(bill, made.payment_id);
    if (provider === 'mpesa') return { scope };
    const intent = await createStripeSubscriptionIntent(
      {
        secretKey: stripeCustody.secretKey,
        livemode: false,
        amountMinor: '10000',
        currency: 'USD',
        tenantId: bill.tenantId,
        invoiceId: bill.invoiceId,
        paymentId: made.payment_id,
      },
      made.reservation_key,
      {
        post: async (url, body, options) => {
          const reply = await transport.request({
            method: 'POST',
            url,
            body,
            headers: options.headers,
          });
          return { data: reply.body };
        },
      },
    );
    return { scope, intent };
  };
  for (const [name, country] of [
    ['a school-finance card request in flight is never posted over', 'GH'],
    ['a school-finance M-Pesa request in flight is never posted over', 'KE'],
  ])
    await section(name, async () => {
      const bill = await h.invoice(country);
      const kenya = country === 'KE';
      const provider = kenya ? 'mpesa' : 'stripe';
      const transport = kenya ? h.mpesaStub() : h.stripeStub();
      const service = kenya
        ? h.mpesaService(transport)
        : h.stripeService(transport).service;
      const sends = () => (kenya ? transport.stk : transport.posts);
      const { scope, intent } = await financeInFlight(bill, provider, transport);
      const before = sends();
      await h.quotes.publish(scope).catch(() => {});
      await assert.rejects(service.collect(scope, provider, PHONE), prompted);
      assert.equal(sends(), before);
      assert.deepEqual(await kinds(scope), []);
      await assert.rejects(h.quotes.reserve(bill), prompted);
      // The finance path still completes its own handoff.
      const handed = await h.db.query(
        `UPDATE public.subscription_payments SET payment_reference=$3
         WHERE tenant_id=$1 AND id=$2 AND status='pending' AND payment_reference ~ '^(stripe|mpesa)-reservation:'`,
        [bill.tenantId, scope.paymentId, intent?.id ?? 'ck-finance'],
      );
      assert.equal(handed.affectedRows, 1);
      // Once that reservation is retired the platform path can collect.
      await h.db.query(
        `UPDATE public.subscription_payments SET status='failed' WHERE tenant_id=$1 AND id=$2`,
        [bill.tenantId, scope.paymentId],
      );
      const next = await h.platform(bill);
      await service.collect(next, provider, PHONE);
      assert.ok((await kinds(next)).includes('bound'));
    });
  await section(
    'the finance path never posts a platform reservation',
    async () => {
      for (const [country, provider, outcome] of [
        ['GH', 'stripe', 'recover'],
        ['KE', 'mpesa', 'in_progress'],
      ]) {
        const bill = await h.invoice(country);
        const scope = await h.platform(bill);
        const answer = await h.financeReserve(bill, provider);
        assert.equal(answer.outcome, outcome);
        assert.match((await row(scope)).payment_reference, /^platform-reservation:/);
        // The platform's own open reservation is reused, never doubled.
        assert.equal(await h.quotes.reserve(bill), scope.paymentId);
      }
    },
  );
  await section(
    'an unclaimed stale reservation gives way to the amount now due',
    async () => {
      const bill = await h.invoice('GH');
      const stale = await h.platform(bill);
      await h.completed(stale, 60);
      const { service } = h.stripeService(h.stripeStub());
      await assert.rejects(
        service.collect(stale, 'stripe'),
        (error) => error.code === 'PLATFORM_PAYMENT_QUOTE_STALE',
      );
      const next = await h.platform(bill, '4000');
      assert.notEqual(next.paymentId, stale.paymentId);
      assert.equal((await row(stale)).status, 'failed');
      await service.collect(next, 'stripe');
      assert.ok((await kinds(next)).includes('bound'));
      // A claimed reservation is never retired this way.
      await h.completed(next, 30);
      assert.equal(await h.quotes.reserve(bill), next.paymentId);
    },
  );
  await section('a reservation is made for one tenant and school', async () => {
    const bill = await h.invoice('GH');
    const other = await h.tenant('GH');
    for (const wrong of [
      { ...bill, tenantId: other.tenantId },
      { ...bill, schoolId: other.schoolId },
    ])
      await assert.rejects(
        h.quotes.reserve(wrong),
        (error) => error.code === 'PLATFORM_PAYMENT_NOT_FOUND',
      );
    assert.equal(await pendingRows(bill), 0);
  });
} finally {
  await h.db.close();
}
process.stdout.write(JSON.stringify(h.report));
