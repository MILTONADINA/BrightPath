import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

const TARGETED_FINANCIAL_EVENTS = [
  // Stripe API 2023-10-16 uses charge.refund.updated for a charge-backed
  // asynchronous refund whose Refund.status later becomes failed.
  "charge.refund.updated",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
  "charge.dispute.funds_withdrawn",
  "charge.dispute.funds_reinstated",
] as const;

Deno.test("the pinned Stripe financial lifecycle events do not fall through default", async () => {
  const src = await Deno.readTextFile(
    new URL("./stripe-financial-lifecycle.ts", import.meta.url),
  );
  const handler = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  assert(
    handler.includes('apiVersion: "2023-10-16"'),
    "event contracts must stay tied to the webhook's pinned API version",
  );
  const handled = TARGETED_FINANCIAL_EVENTS.filter((eventType) =>
    src.includes(`case "${eventType}"`)
  );

  assertEquals(
    handled,
    TARGETED_FINANCIAL_EVENTS,
    "every 2023-10-16 refund-failure/dispute event needs an explicit branch",
  );
  assert(
    !src.includes('case "refund.failed"'),
    "refund.failed is not the charge-backed failure event for API 2023-10-16",
  );
});
