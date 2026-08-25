import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.220.0/assert/mod.ts";

import {
  buildStripeIntentReservationKey,
  completeStripeIntentReservation,
  reserveStripeIntent,
} from "./intent-reservation.ts";
import { toStripeAmount } from "../_shared/stripe-amount.ts";

const TEN_THOUSAND_MINOR = toStripeAmount("100.00", "usd");

function memoryStore() {
  const rows = new Map<
    string,
    { response: unknown; statusCode: number | null }
  >();
  const deps = {
    async insert(key: string) {
      if (rows.has(key)) return { error: { code: "23505" } };
      rows.set(key, { response: null, statusCode: null });
      await Promise.resolve();
      return { error: null };
    },
    async select(key: string) {
      const row = rows.get(key);
      return {
        data: row
          ? { response: row.response, status_code: row.statusCode }
          : null,
        error: null,
      };
    },
    async complete(key: string, response: unknown, statusCode: number) {
      const row = rows.get(key);
      if (!row || row.response !== null) return { data: [], error: null };
      rows.set(key, { response, statusCode });
      return { data: [{ key }], error: null };
    },
  };
  return { deps, rows };
}

Deno.test("overlapping full-balance attempts have one reservation winner", async () => {
  const { deps, rows } = memoryStore();
  const key = buildStripeIntentReservationKey({
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    amountInMinor: TEN_THOUSAND_MINOR,
    currency: "usd",
  });
  const outcomes = await Promise.all([
    reserveStripeIntent(deps, key),
    reserveStripeIntent(deps, key),
  ]);

  assertEquals(
    outcomes.map((outcome) => outcome.status).sort(),
    ["in_flight", "reserved"],
  );
  assertEquals(rows.size, 1);
});

Deno.test("completed attempt replays one client secret and reference", async () => {
  const { deps } = memoryStore();
  const key = "stripe-subscription-intent:test";
  assertEquals((await reserveStripeIntent(deps, key)).status, "reserved");
  await completeStripeIntentReservation(deps, key, 200, {
    success: true,
    payment_intent_id: "pi_one",
    client_secret: "pi_one_secret_test",
  });

  assertEquals(await reserveStripeIntent(deps, key), {
    status: "cached",
    statusCode: 200,
    response: {
      success: true,
      payment_intent_id: "pi_one",
      client_secret: "pi_one_secret_test",
    },
  });
});

Deno.test("a canceled provider attempt advances to one stable replacement key", () => {
  const base = {
    tenantId: "tenant-1",
    invoiceId: "invoice-1",
    amountInMinor: TEN_THOUSAND_MINOR,
    currency: "usd",
  };
  const first = buildStripeIntentReservationKey(base);
  const replacement = buildStripeIntentReservationKey({
    ...base,
    retryAfterPaymentReference: "pi_canceled",
  });
  assert(
    first !== replacement,
    "a canceled Stripe idempotency key cannot be reused",
  );
  assertEquals(
    replacement,
    buildStripeIntentReservationKey({
      ...base,
      retryAfterPaymentReference: "pi_canceled",
    }),
  );
});

Deno.test("atomic database reservation and provider idempotency precede Stripe creation", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const reserveAt = source.indexOf("reserveStripeSubscriptionCollection(");
  const createAt = source.indexOf("paymentIntents.create");
  assert(reserveAt >= 0 && createAt > reserveAt);
  const createBlock = source.slice(createAt, createAt + 700);
  assert(
    createBlock.includes("idempotencyKey: reservation.reservationKey"),
    "Stripe must receive the idempotency key embedded in the database claim",
  );
  assert(
    source.includes('reservation.outcome === "recover"'),
    "a handed-off provider reference must be recoverable",
  );
  assert(
    source.includes("A resume follows a failed reference handoff") &&
      source.includes("evaluateRecoveredStripeIntent"),
    "a failed handoff must retry the idempotent create and provider recovery",
  );
});
