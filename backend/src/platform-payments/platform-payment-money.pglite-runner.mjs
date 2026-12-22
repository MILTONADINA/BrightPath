// Money flows of the platform path on the whole committed migration chain, for
// platform-payment-money.repo-contract.test.ts. Prints one JSON report of
// section name to "ok" or the failure.
import assert from 'node:assert/strict';
import { harness } from './platform-payment-money.pglite-harness.mjs';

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
} finally {
  await h.db.close();
}
process.stdout.write(JSON.stringify(h.report));
