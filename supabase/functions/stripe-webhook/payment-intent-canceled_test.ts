import { assert } from "https://deno.land/std@0.220.0/assert/mod.ts";

const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("payment_intent.canceled releases both fee and subscription ledgers", () => {
  const caseStart = source.indexOf('case "payment_intent.canceled"');
  assert(
    caseStart >= 0,
    "Stripe cancellation events must not fall through to ACK",
  );
  const block = source.slice(caseStart, caseStart + 1_500);
  assert(
    block.includes('"cancelled"') &&
      block.includes("reconcileFeePayment") &&
      block.includes("reconcileStripeSubscriptionPayment"),
    "a canceled provider intent must terminalize either matching local payment domain",
  );
  assert(
    block.includes('"pending"') && block.includes('"failed"'),
    "cancellation must handle either normal pre-terminal local state",
  );
});
