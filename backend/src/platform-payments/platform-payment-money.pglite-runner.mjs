// Money flows of the platform path on the whole committed migration chain, for
// platform-payment-money.repo-contract.test.ts. Prints one JSON report of
// section name to "ok" or the failure.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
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
      // The stubbed status query answers a cancelled prompt for every M-Pesa
      // row; a platform row's marker is not one of them.
      const kenya = await seed('KE');
      await h
        .mpesaService(h.mpesaStub())
        .collect(kenya, 'mpesa', '0712345678');
      assert.deepEqual(await h.cleanup(), []);
      assert.equal((await row(kenya)).status, 'pending');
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
  await section('a Daraja 5xx or 429 with an error body keeps the claim', async () => {
    for (const status of [429, 500, 503]) {
      const scope = await seed('KE');
      const transport = h.mpesaStub({
        stkReply: {
          status,
          body: { errorCode: '500.001.1001', errorMessage: 'subscriber busy' },
        },
      });
      const service = h.mpesaService(transport);
      await assert.rejects(
        service.collect(scope, 'mpesa', PHONE),
        (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
      );
      transport.stkReply = null;
      assert.equal(
        (await service.collect(scope, 'mpesa', PHONE)).status,
        'indeterminate',
      );
      assert.equal(transport.stk, 1, `one prompt after ${status}`);
      assert.equal((await row(scope)).status, 'pending');
      assert.deepEqual(await kinds(scope), [
        'reserved',
        'claimed',
        'dispatched',
        'observed',
      ]);
    }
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
      h.clock.at = new Date(h.clock.at.getTime() + 60_000);
      assert.equal(
        (await service.reconcile(scope, 'stripe')).released,
        'never_dispatched',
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
  await section(
    'an M-Pesa prompt never confirmed paid or cancelled has an operator way out',
    async () => {
      const scope = await seed('KE');
      // Insufficient funds: the platform holds it as unknown, not as failed.
      const transport = h.mpesaStub({ queryCode: '1' });
      const service = h.mpesaService(transport);
      await service.collect(scope, 'mpesa', PHONE);
      assert.equal(
        (await service.reconcile(scope, 'mpesa')).status,
        'indeterminate',
      );
      // What the callback intake records for a code it does not know.
      await h.ledger.append(scope, {
        status: 'indeterminate',
        eventId: 'review:code',
        fingerprint: 'c',
        mpesa: { reason: 'unknown_callback_code' },
      });
      const retire = () => service.retireStranded(scope, 'mpesa', OPERATOR);
      await assert.rejects(retire(), /PLATFORM_PAYMENT_RELEASE_REFUSED/);
      h.clock.at = new Date('2026-12-23T13:00:00Z');
      await assert.rejects(service.reconcile(scope, 'mpesa'), stranded);
      await assert.rejects(service.collect(scope, 'mpesa', PHONE), stranded);
      assert.equal((await retire()).released, 'operator_no_intent');
      transport.queryCode = '0';
      await paidAgain(scope, (retry) => service.collect(retry, 'mpesa', PHONE));
      assert.equal(
        (await service.reconcile(scope, 'mpesa')).status,
        'quarantined',
      );
    },
  );
  await section(
    'an operator cannot retire an attempt that reported money',
    async () => {
      const scope = await seed('KE');
      const service = h.mpesaService(h.mpesaStub());
      await service.collect(scope, 'mpesa', PHONE);
      await h.ledger.append(scope, {
        status: 'indeterminate',
        eventId: 'review:held',
        fingerprint: 'r',
        mpesa: { reason: 'callback_amount_mismatch' },
      });
      h.clock.at = new Date('2026-12-23T13:00:00Z');
      await assert.rejects(
        service.retireStranded(scope, 'mpesa', OPERATOR),
        /PLATFORM_PAYMENT_RELEASE_REFUSED/,
      );
      assert.equal((await row(scope)).status, 'pending');
    },
  );
  await section(
    'reserve, release and retire run under the service role',
    async () => {
      await h.db.exec('GRANT USAGE ON SCHEMA public TO service_role');
      const bill = await h.invoice('KE');
      const transport = h.mpesaStub({ oauthStatus: 500 });
      const service = h.mpesaService(transport);
      await h.db.exec('SET ROLE service_role');
      try {
        const first = await h.platform(bill);
        await assert.rejects(
          service.collect(first, 'mpesa', PHONE),
          (error) => error.code === 'PROVIDER_REQUEST_NOT_SENT',
        );
        const second = await h.platform(bill);
        Object.assign(transport, { oauthStatus: 200, loseStk: true });
        await assert.rejects(
          service.collect(second, 'mpesa', PHONE),
          (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
        );
        h.clock.at = new Date('2026-12-23T13:00:00Z');
        await service.retireStranded(second, 'mpesa', OPERATOR);
        const third = await h.platform(bill);
        await h.ledger.reserve(third, 'mpesa', '174379');
        await h.ledger.claim(third);
        assert.equal(
          (await h.ledger.releaseUndispatched(third)).released,
          'never_dispatched',
        );
        assert.deepEqual(
          [(await row(first)).status, (await row(second)).status],
          ['failed', 'failed'],
        );
      } finally {
        await h.db.exec('RESET ROLE');
      }
    },
  );
  const {
    createStripeSubscriptionIntent,
  } = require('../finance/subscription-stripe-provider.helper.ts');
  const {
    handoffStripeSubscriptionCollection,
    handoffMpesaSubscriptionCollection,
  } = require('../finance/subscription-collection-lifecycle.helper.ts');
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
      // The finance path still completes its own handoff, by its own helper.
      const identity = {
        paymentId: scope.paymentId,
        tenantId: bill.tenantId,
        invoiceId: bill.invoiceId,
        localReference: `${provider === 'mpesa' ? 'mpesa' : 'stripe'}-reservation:${scope.paymentId}`,
      };
      if (kenya)
        assert.equal(
          await handoffMpesaSubscriptionCollection(
            h.prisma,
            identity,
            'ck-finance',
          ),
          'mapped',
        );
      else
        await handoffStripeSubscriptionCollection(h.prisma, identity, intent.id);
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
  const dispatch = (scope) =>
    h.journal.transact(scope, () => ({
      entries: [
        { kind: 'dispatched', actor: 'server', at: '2026-12-22T12:00:00Z' },
      ],
      value: undefined,
    }));
  const claimed = async (country = 'GH') => {
    const scope = await seed(country);
    const kenya = country === 'KE';
    await h.ledger.reserve(
      scope,
      kenya ? 'mpesa' : 'stripe',
      kenya ? '174379' : 'acct_test1',
    );
    await h.ledger.claim(scope);
    return scope;
  };
  await section(
    'a release as never sent and a dispatch cannot both win',
    async () => {
      // Async, so that a missing method still waits for the other writer.
      const giveUp = async (scope) => h.ledger.releaseUndispatched(scope);
      const sent = await claimed();
      const [, answered] = await Promise.allSettled([
        dispatch(sent),
        giveUp(sent),
      ]);
      assert.equal(answered.status, 'fulfilled', String(answered.reason));
      assert.equal(answered.value.released, undefined);
      assert.deepEqual(await kinds(sent), [
        'reserved',
        'claimed',
        'dispatched',
      ]);
      assert.equal((await row(sent)).status, 'pending');
      const unsent = await claimed();
      const [release, send] = await Promise.allSettled([
        giveUp(unsent),
        dispatch(unsent),
      ]);
      assert.equal(release.status, 'fulfilled', String(release.reason));
      assert.equal(release.value.released, 'never_dispatched');
      // The retired reservation is what the collection guard sees first.
      assert.equal(send.reason?.code, 'PLATFORM_PAYMENT_QUOTE_STALE');
      assert.deepEqual(await kinds(unsent), [
        'reserved',
        'claimed',
        'released:never_dispatched',
      ]);
    },
  );
  await section(
    'reconcile leaves a claim that may still be on its way to send',
    async () => {
      const live = await seed();
      let early;
      const transport = h.stripeStub({
        beforeAccount: async (read) => {
          if (read !== 2) return;
          early = await h
            .stripeService(h.stripeStub())
            .service.reconcile(live, 'stripe');
        },
      });
      await h.stripeService(transport).service.collect(live, 'stripe');
      assert.equal(early.released, undefined);
      assert.equal(transport.posts, 1);
      // A claim nothing followed is freed once it is a minute old, not before.
      const left = await claimed();
      const { service } = h.stripeService(h.stripeStub());
      const at = h.clock.at;
      h.clock.at = new Date(at.getTime() + 59_999);
      assert.equal(
        (await service.reconcile(left, 'stripe')).released,
        undefined,
      );
      h.clock.at = new Date(at.getTime() + 60_000);
      assert.equal(
        (await service.reconcile(left, 'stripe')).released,
        'never_dispatched',
      );
      h.clock.at = at;
    },
  );
  await section(
    'reconcile never releases an attempt that was dispatched meanwhile',
    async () => {
      const scope = await claimed();
      const { service } = h.stripeService(h.stripeStub());
      h.clock.at = new Date(h.clock.at.getTime() + 60_000);
      // reconcile reads first; the dispatch commits before it can write.
      const [answer] = await Promise.all([
        service.reconcile(scope, 'stripe').catch((error) => error),
        dispatch(scope),
      ]);
      assert.ok(!(await kinds(scope)).some((k) => k.startsWith('released')));
      assert.equal((await row(scope)).status, 'pending');
      assert.ok(answer);
    },
  );
  await section(
    'the database refuses a never-sent release after a dispatch',
    async () => {
      const scope = await claimed();
      await dispatch(scope);
      await assert.rejects(
        h.db.query(
          `INSERT INTO public.platform_payment_journal
           (tenant_id,school_id,payment_id,sequence,provider,merchant,entry)
           VALUES ($1,$2,$3,4,'stripe','acct_test1',
             '{"kind":"released","actor":"server","at":"2026-12-22T12:00:00Z","reason":"never_dispatched"}'::jsonb)`,
          [scope.tenantId, scope.schoolId, scope.paymentId],
        ),
        /PLATFORM_PAYMENT_RELEASE_REFUSED/,
      );
      assert.equal((await row(scope)).status, 'pending');
    },
  );
  await section(
    'a success reported after any release is quarantined',
    async () => {
      const late = async (scope, provider) => {
        if (!(await h.ledger.get(scope)).binding)
          await h.ledger.bind(
            scope,
            {
              providerRef: `late-${scope.paymentId}`,
              merchantRequestId: provider === 'mpesa' ? 'm-late' : '',
            },
            'callback',
          );
        await h.ledger.append(scope, {
          status: 'paid',
          eventId: `query:late-${scope.paymentId}`,
          fingerprint: 'late',
        });
        assert.equal((await h.ledger.get(scope)).status, 'quarantined');
        assert.ok(
          (await kinds(scope)).includes('observed'),
          'the report is recorded',
        );
      };
      for (const reason of ['never_dispatched', 'stale_quote', 'not_sent']) {
        const scope = await claimed('KE');
        await h.ledger.release(scope, reason);
        await late(scope, 'mpesa');
      }
      const rejected = await claimed('KE');
      await dispatch(rejected);
      await h.ledger.release(rejected, 'rejected');
      await late(rejected, 'mpesa');
      const failed = await claimed('KE');
      await dispatch(failed);
      await h.ledger.bind(failed, {
        providerRef: `ck-${failed.paymentId}`,
        merchantRequestId: 'm-f',
      });
      await h.ledger.append(failed, {
        status: 'indeterminate',
        eventId: 'review:late',
        fingerprint: 'r',
        mpesa: { reason: 'duplicate_metadata' },
      });
      // Held first, then given up by the database's own proof of failure.
      const given = await claimed('KE');
      await dispatch(given);
      await h.ledger.bind(given, {
        providerRef: `ck-${given.paymentId}`,
        merchantRequestId: 'm-g',
      });
      await h.ledger.append(given, {
        status: 'failed',
        eventId: 'query:failed',
        fingerprint: 'f',
      });
      assert.equal((await h.ledger.get(given)).released, 'terminal_failure');
      await late(given, 'mpesa');
    },
  );
  await section(
    'a quote gone stale at dispatch answers QUOTE_STALE and sends nothing',
    async () => {
      const bill = await h.invoice('GH');
      const scope = await h.platform(bill);
      const transport = h.stripeStub();
      // Another payment lands after the claim, before the dispatch.
      transport.beforeAccount = async (read) => {
        if (read === 3) await h.completed(scope, 60);
      };
      const { service } = h.stripeService(transport);
      await assert.rejects(
        service.collect(scope, 'stripe'),
        (error) => error.code === 'PLATFORM_PAYMENT_QUOTE_STALE',
      );
      assert.equal(transport.posts, 0);
      // No dispatch and no provider outcome; the committed claim is released.
      assert.deepEqual(await kinds(scope), [
        'reserved',
        'claimed',
        'released:stale_quote',
      ]);
      const next = await h.platform(bill, '4000');
      await service.collect(next, 'stripe');
      assert.ok((await kinds(next)).includes('bound'));
    },
  );
  await section(
    'a reference held by another reservation row binds nothing',
    async () => {
      const scope = await seed();
      await h.db.query(
        `INSERT INTO public.subscription_payments (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
         VALUES (gen_random_uuid(),$1,$2,100,'USD','card','pi_held','failed')`,
        [scope.tenantId, scope.invoiceId],
      );
      const transport = h.stripeStub({ reference: 'pi_held' });
      const { service } = h.stripeService(transport);
      await assert.rejects(
        service.collect(scope, 'stripe'),
        (error) => error.code === 'PLATFORM_PAYMENT_REFERENCE_HELD',
      );
      assert.ok(!(await kinds(scope)).includes('bound'));
      assert.equal((await h.ledger.get(scope)).status, 'indeterminate');
      assert.equal((await row(scope)).status, 'pending');
    },
  );
  const notPayable = (error) =>
    error.code === 'PLATFORM_PAYMENT_NOT_PAYABLE';
  const invoiceFor = async (country, total) => {
    const bill = await h.invoice(country);
    await h.db.query(
      `UPDATE public.subscription_invoices SET amount=$2,total_amount=$2 WHERE id=$1`,
      [bill.invoiceId, total],
    );
    return bill;
  };
  await section(
    'a reservation no provider can take is refused before it is made',
    async () => {
      for (const [country, total] of [
        ['KE', '100.50'],
        ['KE', '10000001.00'],
        ['GH', '1000000.00'],
      ]) {
        const bill = await invoiceFor(country, total);
        await assert.rejects(h.quotes.reserve(bill), notPayable, total);
        assert.equal(await pendingRows(bill), 0);
        // The school-finance card path keeps working for that invoice.
        const made = await financeReserve(bill, 'stripe');
        assert.equal(made.outcome, 'reserved', total);
      }
      // The largest amounts each provider takes are still reserved.
      for (const [country, total] of [
        ['KE', '10000000.00'],
        ['GH', '999999.99'],
      ])
        assert.ok(await h.quotes.reserve(await invoiceFor(country, total)));
    },
  );
  await section(
    'a never-claimed reservation is cancelled on a recorded decision',
    async () => {
      const bill = await h.invoice('GH');
      const scope = await h.platform(bill);
      const transport = h.stripeStub();
      const { service } = h.stripeService(transport);
      const cancel = (operator = OPERATOR, of = scope) =>
        service.cancelReservation(of, 'stripe', operator);
      for (const operator of [
        { actorId: '', evidence: 'x' },
        { actorId: 'operator-1', evidence: '' },
      ])
        await assert.rejects(
          cancel(operator),
          /PLATFORM_PAYMENT_RELEASE_REFUSED/,
        );
      assert.equal((await cancel()).released, 'cancelled');
      assert.equal((await row(scope)).status, 'failed');
      assert.deepEqual(await kinds(scope), ['reserved', 'released:cancelled']);
      await assert.rejects(service.collect(scope, 'stripe'));
      assert.equal(transport.posts, 0);
      assert.equal(
        (await financeReserve(bill, 'stripe')).outcome,
        'reserved',
      );
      // A claimed attempt may have been sent: it is never cancelled.
      const sent = await seed();
      await h.ledger.reserve(sent, 'stripe', 'acct_test1');
      await h.ledger.claim(sent);
      await assert.rejects(
        cancel(OPERATOR, sent),
        /PLATFORM_PAYMENT_RELEASE_REFUSED/,
      );
      assert.equal((await row(sent)).status, 'pending');
    },
  );
  await section(
    'a completed payment in another currency makes the invoice not payable',
    async () => {
      const bill = await h.invoice('GH');
      const stale = await h.platform(bill);
      // The total has room for both sums, so only the currency refuses.
      await h.db.query(
        `UPDATE public.subscription_invoices SET amount=200,total_amount=200 WHERE id=$1`,
        [bill.invoiceId],
      );
      await h.completed({ ...stale, currency: 'KES' }, 60);
      const transport = h.stripeStub();
      const { service } = h.stripeService(transport);
      await assert.rejects(
        service.collect(stale, 'stripe'),
        (error) => error.code === 'PLATFORM_PAYMENT_QUOTE_STALE',
      );
      assert.equal(transport.posts, 0);
      await assert.rejects(h.quotes.reserve(bill), notPayable);
      const fresh = await h.invoice('GH');
      await h.completed({ ...fresh, currency: 'KES' }, 60);
      await assert.rejects(h.quotes.reserve(fresh), notPayable);
    },
  );
  const entries = async (scope) =>
    (
      await h.db.query(
        `SELECT entry FROM public.platform_payment_journal WHERE tenant_id=$1 AND school_id=$2 AND payment_id=$3 ORDER BY sequence`,
        [scope.tenantId, scope.schoolId, scope.paymentId],
      )
    ).rows.map((r) => r.entry);
  const stale = (error) => error.code === 'PLATFORM_PAYMENT_QUOTE_STALE';
  await section(
    'a success for more than is still due is held for reconciliation',
    async () => {
      for (const elsewhere of [60, 100]) {
        const scope = await seed();
        const { service, initiation } = h.stripeService(h.stripeStub());
        await service.collect(scope, 'stripe');
        const secret = await initiation.checkout(scope);
        await h.completed(scope, elsewhere);
        Object.assign(h.intents.get(secret.payment_intent_id), {
          status: 'succeeded',
          amount_received: 10000,
        });
        const held = await service.reconcile(scope, 'stripe');
        assert.deepEqual(
          [held.status, held.reconciliationRequired],
          ['indeterminate', true],
          `${elsewhere} elsewhere`,
        );
        const observed = (await entries(scope)).at(-1).observation;
        assert.deepEqual(
          [observed.mismatch, observed.reportedStatus],
          ['over_outstanding', 'paid'],
        );
        const count = (await entries(scope)).length;
        await service.reconcile(scope, 'stripe');
        await service.reconcile(scope, 'stripe');
        assert.equal((await entries(scope)).length, count, 'replay adds none');
      }
      // Each of these leaves the sum still covering it, and is held all the same.
      const grown = (scope) =>
        h.db.query(
          `UPDATE public.subscription_invoices SET amount=200,total_amount=200 WHERE id=$1`,
          [scope.invoiceId],
        );
      for (const [name, change] of [
        [
          'another currency completed',
          async (scope) => {
            await grown(scope);
            await h.completed({ ...scope, currency: 'KES' }, 60);
          },
        ],
        [
          'the invoice cancelled',
          (scope) =>
            h.db.query(
              `UPDATE public.subscription_invoices SET status='cancelled' WHERE id=$1`,
              [scope.invoiceId],
            ),
        ],
        [
          'the row already completed by another path',
          (scope) =>
            h.db.query(
              `UPDATE public.subscription_payments SET status='completed' WHERE id=$1`,
              [scope.paymentId],
            ),
        ],
      ]) {
        const scope = await seed();
        const { service, initiation } = h.stripeService(h.stripeStub());
        await service.collect(scope, 'stripe');
        const secret = await initiation.checkout(scope);
        await change(scope);
        Object.assign(h.intents.get(secret.payment_intent_id), {
          status: 'succeeded',
          amount_received: 10000,
        });
        const held = await service.reconcile(scope, 'stripe');
        assert.equal(held.status, 'indeterminate', name);
        assert.equal(
          (await entries(scope)).at(-1).observation.mismatch,
          'over_outstanding',
          name,
        );
      }
      // Once read as paid, a later report is not re-judged.
      const settled = await seed();
      const after = h.stripeService(h.stripeStub());
      await after.service.collect(settled, 'stripe');
      await h.ledger.append(settled, {
        status: 'paid',
        eventId: 'first',
        fingerprint: 'a',
      });
      await h.completed(settled, 100);
      await h.ledger.append(settled, {
        status: 'paid',
        eventId: 'second',
        fingerprint: 'b',
      });
      assert.equal((await h.ledger.get(settled)).status, 'paid');
      assert.equal((await entries(settled)).at(-1).observation.status, 'paid');
      // M-Pesa: the same hold through its own status query.
      const kenya = await seed('KE');
      const mpesa = h.mpesaService(h.mpesaStub());
      await mpesa.collect(kenya, 'mpesa', PHONE);
      await h.completed(kenya, 60);
      assert.equal(
        (await mpesa.reconcile(kenya, 'mpesa')).status,
        'indeterminate',
      );
    },
  );
  await section(
    'recovery after a lost card reply sends nothing once less is due',
    async () => {
      const scope = await seed();
      const transport = h.stripeStub();
      const real = transport.request.bind(transport);
      let drop = true;
      // The first request never reaches the provider.
      transport.request = (input) => {
        if (drop && input.method === 'POST') {
          drop = false;
          return Promise.reject(new Error('request lost'));
        }
        return real(input);
      };
      const { service } = h.stripeService(transport);
      await assert.rejects(
        service.collect(scope, 'stripe'),
        (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
      );
      await h.completed(scope, 60);
      await assert.rejects(service.reconcile(scope, 'stripe'), stale);
      assert.equal(transport.posts, 0);
      assert.ok(!(await kinds(scope)).includes('bound'));
      assert.equal((await row(scope)).status, 'pending');
    },
  );
  await section(
    'checkout serves no card secret once less is due',
    async () => {
      const scope = await seed();
      const { service, initiation } = h.stripeService(h.stripeStub());
      await service.collect(scope, 'stripe');
      assert.ok((await initiation.checkout(scope)).client_secret);
      await h.completed(scope, 60);
      await assert.rejects(initiation.checkout(scope), stale);
    },
  );
  await section(
    'an operator retire asks the provider first for a bound prompt',
    async () => {
      const scope = await seed('KE');
      const transport = h.mpesaStub();
      const real = transport.request.bind(transport);
      let queryDown = false;
      transport.request = (input) =>
        queryDown && input.url.endsWith('/stkpushquery/v1/query')
          ? Promise.resolve({ status: 500, body: {} })
          : real(input);
      const service = h.mpesaService(transport);
      await service.collect(scope, 'mpesa', PHONE);
      h.clock.at = new Date('2026-12-23T13:00:00Z');
      const retire = () => service.retireStranded(scope, 'mpesa', OPERATOR);
      queryDown = true;
      await assert.rejects(
        retire(),
        (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
      );
      assert.equal((await row(scope)).status, 'pending');
      assert.ok(!(await kinds(scope)).some((k) => k.startsWith('released')));
      // Paid, and neither a callback nor a reconcile has run.
      queryDown = false;
      await assert.rejects(retire(), /PLATFORM_PAYMENT_RELEASE_REFUSED/);
      assert.equal((await h.ledger.get(scope)).status, 'paid');
      assert.equal((await row(scope)).status, 'pending');
      // The one reservation stays, so the school is not prompted again.
      assert.equal(await h.quotes.reserve(scope), scope.paymentId);
      assert.equal(transport.stk, 1);
    },
  );
  const LATER = new Date('2026-12-23T13:00:00Z');
  const refused = /PLATFORM_PAYMENT_RELEASE_REFUSED/;
  const paymentRow = (scope, set) =>
    h.db.query(
      `UPDATE public.subscription_payments SET ${set} WHERE tenant_id=$1 AND id=$2`,
      [scope.tenantId, scope.paymentId],
    );
  const observe = (scope, observation, kind = 'observed') =>
    h.journal.transact(scope, () => ({
      entries: [
        kind === 'contradicted'
          ? {
              kind,
              actor: 'provider',
              at: h.clock.at.toISOString(),
              eventId: 'e',
              fingerprint: 'f',
            }
          : {
              kind,
              actor: 'provider',
              at: h.clock.at.toISOString(),
              observation,
            },
      ],
      value: undefined,
    }));
  /** A journal line written past the ledger, at the next free sequence. */
  const insertEntry = (scope, entry) =>
    h.db.query(
      `INSERT INTO public.platform_payment_journal
         (tenant_id,school_id,payment_id,sequence,provider,merchant,entry)
       SELECT $1::uuid,$2::uuid,$3::uuid,
         (SELECT COALESCE(max(sequence),0)+1 FROM public.platform_payment_journal
           WHERE tenant_id=$1::uuid AND school_id=$2::uuid AND payment_id=$3::uuid),
         'stripe','acct_test1',$4::jsonb`,
      [scope.tenantId, scope.schoolId, scope.paymentId, JSON.stringify(entry)],
    );
  await section(
    'a card success after a lost reply was given up is quarantined',
    async () => {
      h.clock.at = new Date('2026-12-22T12:00:00Z');
      const scope = await seed();
      const transport = h.stripeStub({ losePost: true });
      const { service } = h.stripeService(transport);
      await assert.rejects(
        service.collect(scope, 'stripe'),
        (error) => error.code === 'PROVIDER_OUTCOME_UNKNOWN',
      );
      h.clock.at = LATER;
      await service.retireStranded(scope, 'stripe', OPERATOR);
      const intent = [...h.intents.values()].find(
        (i) => i.metadata.subscription_payment_id === scope.paymentId,
      );
      Object.assign(intent, { status: 'succeeded', amount_received: 10000 });
      const raw = Buffer.from(
        JSON.stringify({
          id: 'evt_late_card',
          type: 'payment_intent.succeeded',
          livemode: false,
          data: { object: intent },
        }),
      );
      const stamp = LATER.getTime() / 1000;
      const digest = createHmac('sha256', stripeCustody.webhookSecret)
        .update(`${stamp}.`)
        .update(raw)
        .digest('hex');
      for (const delivery of [1, 2]) {
        const held = await service.callback(
          'stripe',
          raw,
          `t=${stamp},v1=${digest}`,
        );
        assert.equal(held.status, 'quarantined', `delivery ${delivery}`);
      }
      const late = (await entries(scope)).filter(
        (e) => e.observation?.eventId === 'evt_late_card',
      );
      assert.equal(late.length, 1);
      assert.equal(late[0].observation.reportedStatus, 'paid');
      // Another tenant named by a signed event finds nothing.
      const sign = (data, id) => {
        const body = Buffer.from(
          JSON.stringify({
            id,
            type: 'payment_intent.succeeded',
            livemode: false,
            data: { object: data },
          }),
        );
        const mac = createHmac('sha256', stripeCustody.webhookSecret)
          .update(`${stamp}.`)
          .update(body)
          .digest('hex');
        return service.callback('stripe', body, `t=${stamp},v1=${mac}`);
      };
      const notFound = (error) => error.code === 'PLATFORM_PAYMENT_NOT_FOUND';
      const other = await seed();
      await assert.rejects(
        sign(
          {
            ...intent,
            metadata: { ...intent.metadata, tenant_id: other.tenantId },
          },
          'evt_other_tenant',
        ),
        notFound,
      );
      // An attempt nobody gave up is not held: the provider retries later.
      h.clock.at = new Date('2026-12-22T12:00:00Z');
      const waiting = await seed();
      const unsent = h.stripeStub({ losePost: true });
      await assert.rejects(
        h.stripeService(unsent).service.collect(waiting, 'stripe'),
      );
      h.clock.at = LATER;
      const written = (await entries(waiting)).length;
      const pending = [...h.intents.values()].find(
        (i) => i.metadata.subscription_payment_id === waiting.paymentId,
      );
      Object.assign(pending, { status: 'succeeded', amount_received: 10000 });
      await assert.rejects(sign(pending, 'evt_waiting'), notFound);
      assert.equal((await entries(waiting)).length, written);
      h.clock.at = new Date('2026-12-22T12:00:00Z');
    },
  );
  /** A bound, day-old M-Pesa prompt that only an operator could retire. */
  const strandedPrompt = async () => {
    const scope = await seed('KE');
    await h.mpesaService(h.mpesaStub()).collect(scope, 'mpesa', PHONE);
    h.clock.at = LATER;
    return scope;
  };
  await section(
    'F5 an operator retire is refused on each sign of money',
    async () => {
      const base = { status: 'indeterminate', eventId: 'e', fingerprint: 'f' };
      for (const [sign, observation, kind] of [
        ['contradicted', undefined, 'contradicted'],
        ['status paid', { ...base, status: 'paid' }],
        ['reportedStatus paid', { ...base, reportedStatus: 'paid' }],
        ['mismatch', { ...base, mismatch: 'amount_mismatch' }],
        [
          'receipt',
          {
            ...base,
            mpesa: { receipt: 'R1', provenance: 'provider_reported_unverified' },
          },
        ],
      ]) {
        const scope = await strandedPrompt();
        await observe(scope, observation, kind);
        await assert.rejects(
          h.ledger.release(scope, 'operator_no_intent', OPERATOR),
          refused,
          sign,
        );
        assert.equal((await row(scope)).status, 'pending', sign);
        h.clock.at = new Date('2026-12-22T12:00:00Z');
      }
      // With no sign of money the same attempt is retired.
      const clean = await strandedPrompt();
      await h.ledger.release(clean, 'operator_no_intent', OPERATOR);
      assert.equal((await row(clean)).status, 'failed');
    },
  );
  await section('F5 the release guard refuses each unproven case', async () => {
    const card = await seed();
    await h.stripeService(h.stripeStub()).service.collect(card, 'stripe');
    const undispatched = await claimed();
    const sent = await claimed('KE');
    await dispatch(sent);
    h.clock.at = LATER;
    for (const [name, scope, reason, operator] of [
      ['a bound card intent', card, 'operator_no_intent', OPERATOR],
      ['a never-sent attempt', undispatched, 'operator_no_intent', OPERATOR],
      ['no actor', sent, 'operator_no_intent', { actorId: '', evidence: 'x' }],
      ['a stale quote after a dispatch', sent, 'stale_quote'],
    ]) {
      await assert.rejects(
        h.ledger.release(scope, reason, operator),
        refused,
        name,
      );
      assert.equal((await row(scope)).status, 'pending', name);
    }
    // The reservation is not the platform's to retire: no release is recorded.
    const moved = await claimed();
    await paymentRow(moved, `payment_reference='ck-other'`);
    await assert.rejects(h.ledger.release(moved, 'not_sent'), refused);
    assert.ok(!(await kinds(moved)).some((k) => k.startsWith('released')));
  });
  await section(
    'F5 a released attempt is neither dispatched nor released again',
    async () => {
      const scope = await claimed();
      await h.ledger.release(scope, 'not_sent');
      const release = (actor, reason) => ({
        kind: 'released',
        actor,
        at: '2026-12-22T12:00:00Z',
        reason,
      });
      await assert.rejects(
        insertEntry(scope, release('server', 'not_sent')),
        /platform_payment_one_release/,
      );
      // Even a reservation put back to pending by hand is not sent again.
      await paymentRow(scope, `status='pending'`);
      await assert.rejects(dispatch(scope), {
        code: 'PLATFORM_PAYMENT_ATTEMPT_RELEASED',
      });
      const other = await claimed();
      for (const value of [
        release('server', 'bogus'),
        release('provider', 'not_sent'),
      ])
        await assert.rejects(
          insertEntry(other, value),
          /platform_payment_release_shape/,
        );
    },
  );
  await section('F5 a marked reservation is never claimed', async () => {
    const scope = await seed();
    await h.ledger.reserve(scope, 'stripe', 'acct_test1');
    await paymentRow(
      scope,
      `payment_reference='platform-dispatched:${scope.paymentId}'`,
    );
    await assert.rejects(h.ledger.claim(scope), {
      code: 'PLATFORM_PAYMENT_ALREADY_PROMPTED',
    });
  });
  await section('F5 reserve refuses an invoice with nothing to pay', async () => {
    const paid = await h.invoice('GH');
    await h.completed({ ...paid, currency: 'USD' }, 100);
    await assert.rejects(h.quotes.reserve(paid), notPayable);
    const wrongCurrency = await h.invoice('GH');
    await h.db.query(
      `UPDATE public.subscription_invoices SET currency='KES' WHERE id=$1`,
      [wrongCurrency.invoiceId],
    );
    await assert.rejects(h.quotes.reserve(wrongCurrency), notPayable);
    for (const status of ['cancelled', 'void']) {
      const closed = await h.invoice('GH');
      await h.db.query(
        `UPDATE public.subscription_invoices SET status=$2 WHERE id=$1`,
        [closed.invoiceId, status],
      );
      await assert.rejects(
        h.quotes.reserve(closed),
        (error) => error.code === 'PLATFORM_PAYMENT_NOT_FOUND',
        status,
      );
      assert.equal(await pendingRows(closed), 0, status);
    }
  });
  await section(
    'F2 a cancel is refused once anything may have been sent',
    async () => {
      // An observation needs no claim, so only its own rule refuses here.
      const seen = await seed();
      await h.ledger.reserve(seen, 'stripe', 'acct_test1');
      await h.ledger.append(seen, {
        status: 'indeterminate',
        eventId: 'e',
        fingerprint: 'f',
      });
      await assert.rejects(
        h.ledger.release(seen, 'cancelled', OPERATOR),
        refused,
      );
      assert.equal((await row(seen)).status, 'pending');
      // Claimed alone is enough.
      const scope = await claimed();
      await assert.rejects(
        h.ledger.release(scope, 'cancelled', OPERATOR),
        refused,
      );
    },
  );
  const {
    settleFeePaymentInTransaction,
  } = require('../finance/mobile-money-settlement.queries.ts');
  /** Content of every public table, to see exactly which ones a flow changed. */
  const snapshot = async () => {
    const tables = (
      await h.db.query(
        `SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY 1`,
      )
    ).rows.map((r) => r.tablename);
    const state = new Map();
    for (const name of tables)
      state.set(
        name,
        (
          await h.db.query(
            `SELECT md5(COALESCE(string_agg(t::text, '|' ORDER BY t::text), '')) AS h FROM public."${name}" t`,
          )
        ).rows[0].h,
      );
    return state;
  };
  const changedBy = async (flow) => {
    const before = await snapshot();
    await flow();
    const after = await snapshot();
    return [...after.keys()].filter((t) => after.get(t) !== before.get(t));
  };
  /** A parent's pending fee payment of 100.00 on the same school. */
  const feePayment = async (bill, reference) => {
    const ids = (
      await h.db.query(
        `SELECT gen_random_uuid() AS student, gen_random_uuid() AS year,
                gen_random_uuid() AS invoice, gen_random_uuid() AS payment,
                gen_random_uuid() AS clerk`,
      )
    ).rows[0];
    await h.db.query(
      `INSERT INTO public.users (id,email,first_name,last_name)
       VALUES ($1,$1::uuid::text || '@example.test','C','D')`,
      [ids.clerk],
    );
    await h.db.query(
      `INSERT INTO public.students (id,tenant_id,organization_id,admission_number,first_name,last_name)
       VALUES ($1,$2,$3,$1::uuid::text,'A','B')`,
      [ids.student, bill.tenantId, bill.schoolId],
    );
    await h.db.query(
      `INSERT INTO public.academic_years (id,tenant_id,name,start_date,end_date,status)
       VALUES ($1,$2,$1::uuid::text,'2027-01-01','2027-12-31','active')`,
      [ids.year, bill.tenantId],
    );
    await h.db.query(
      `INSERT INTO public.invoices (id,tenant_id,organization_id,invoice_number,student_id,academic_year_id,issue_date,due_date,created_by,subtotal,total_amount,amount_paid,balance,currency,status)
       VALUES ($1,$2,$3,$1::uuid::text,$4,$5,'2027-01-01','2027-02-01',$6,100,100,0,100,'KES','pending')`,
      [ids.invoice, bill.tenantId, bill.schoolId, ids.student, ids.year, ids.clerk],
    );
    await h.db.query(
      `INSERT INTO public.payments (id,tenant_id,receipt_number,student_id,invoice_id,amount,currency,payment_method,payment_reference,payment_date,status)
       VALUES ($1,$2,$1::uuid::text,$3,$4,100,'KES','mpesa',$5,'2026-12-22','pending')`,
      [ids.payment, bill.tenantId, ids.student, ids.invoice, reference],
    );
    return ids.payment;
  };
  const settleFee = (bill, paymentId, reference) =>
    h.db.transaction((tx) =>
      settleFeePaymentInTransaction(h.feeClient(tx), {
        kind: 'fee',
        provider: 'mpesa',
        payment_id: paymentId,
        tenant_id: bill.tenantId,
        processed_at: '2026-12-22T12:00:00.000Z',
        provider_amount: '100.00',
        provider_currency: 'KES',
        provider_reference: reference,
      }),
    );
  await section(
    'P8-72 INV-MONEY-271 a platform collection and a school fee collection write separate ledgers',
    async () => {
      const bill = await h.invoice('KE');
      const scope = await h.platform(bill);
      const transport = h.mpesaStub();
      const service = h.mpesaService(transport);
      // The same provider reference on both sides must not collide.
      transport.stkReply = {
        status: 200,
        body: {
          ResponseCode: '0',
          ResponseDescription: 'ok',
          MerchantRequestID: 'm-shared',
          CheckoutRequestID: 'ck-shared',
          CustomerMessage: 'Pending',
        },
      };
      const feeId = await feePayment(bill, 'ck-shared');
      const platformTables = await changedBy(async () => {
        await service.collect(scope, 'mpesa', PHONE);
        assert.equal((await service.reconcile(scope, 'mpesa')).status, 'paid');
      });
      // The platform's own merchant account, from its injected custody.
      assert.equal(transport.shortcode, '174379');
      assert.deepEqual(platformTables, [
        'platform_payment_journal',
        'subscription_payments',
      ]);
      // A card collection keys the provider request by its own platform
      // reservation, under the platform's injected account.
      const card = await seed();
      let sent;
      const stripe = h.stripeStub();
      const real = stripe.request.bind(stripe);
      stripe.request = (input) => {
        if (input.method === 'POST') sent = input.headers;
        return real(input);
      };
      await h.stripeService(stripe).service.collect(card, 'stripe');
      assert.equal(sent['Idempotency-Key'], card.paymentId);
      assert.equal(sent.Authorization, `Bearer ${stripeCustody.secretKey}`);
      const feeTables = await changedBy(async () => {
        assert.equal(await settleFee(bill, feeId, 'ck-shared'), 'settled');
      });
      for (const table of ['payments', 'invoices', 'payment_allocations'])
        assert.ok(feeTables.includes(table), `fee settlement wrote ${table}`);
      assert.deepEqual(
        feeTables.filter((t) => /^(platform_payment|subscription)_/.test(t)),
        [],
      );
      assert.deepEqual(
        platformTables.filter((t) => feeTables.includes(t)),
        [],
      );
    },
  );
  await section(
    'a reused reservation is read back with the quote it already has',
    async () => {
      const bill = await h.invoice();
      const paymentId = await h.quotes.reserve(bill);
      const owner = {
        tenantId: bill.tenantId,
        schoolId: bill.schoolId,
        paymentId,
      };
      assert.equal(await h.quotes.find(owner), null);
      const first = h.scopeFor(bill, paymentId);
      await h.quotes.publish(first);
      // The same reservation comes back, and its quote stays as it was.
      assert.equal(await h.quotes.reserve(bill), paymentId);
      await assert.rejects(
        h.quotes.publish({ ...first, quoteId: 'quote-again' }),
        (error) => error.code === 'PLATFORM_PAYMENT_EXPECTATION_MISMATCH',
      );
      const { invoiceId, quoteId, country, currency, amountMinor } = first;
      assert.deepEqual(await h.quotes.find(owner), {
        ...owner,
        invoiceId,
        quoteId,
        country,
        currency,
        amountMinor,
      });
      const other = await h.invoice();
      for (const wrong of [
        { ...owner, tenantId: other.tenantId },
        { ...owner, schoolId: other.schoolId },
      ])
        assert.equal(await h.quotes.find(wrong), null);
    },
  );
} finally {
  await h.db.close();
}
process.stdout.write(JSON.stringify(h.report));
