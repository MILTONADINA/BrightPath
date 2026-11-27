import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import { retainRetryableStripeSubscriptionReservation } from "./index.ts";

function reservationDb(options: { row?: unknown; error?: unknown } = {}) {
  const operations: string[] = [];
  return {
    operations,
    db: {
      from(table: string) {
        operations.push(`from:${table}`);
        return {
          select() {
            const chain = {
              eq(column: string, value: unknown) {
                operations.push(`eq:${column}:${value}`);
                return chain;
              },
              maybeSingle() {
                return Promise.resolve({
                  data: options.row ?? { id: "subscription-payment-1" },
                  error: options.error ?? null,
                });
              },
            };
            return chain;
          },
          update() {
            throw new Error("retryable failure must not release reservation");
          },
        };
      },
    },
  };
}

Deno.test("Stripe payment_failed retains the pending subscription reservation", async () => {
  const fake = reservationDb();
  assertEquals(
    await retainRetryableStripeSubscriptionReservation(
      fake.db as never,
      "pi_retryable",
    ),
    true,
  );
  assert(fake.operations.includes("eq:status:pending"));
});

Deno.test("reservation lookup outage is not acknowledged as retained", async () => {
  const fake = reservationDb({ error: { message: "database unavailable" } });
  await assertRejects(
    () =>
      retainRetryableStripeSubscriptionReservation(
        fake.db as never,
        "pi_retryable",
      ),
    Error,
    "database unavailable",
  );
});

Deno.test("payment_failed webhook branch delegates to retention, not failed transition", async () => {
  const source = await Deno.readTextFile(
    new URL("./index.ts", import.meta.url),
  );
  const branch = source.slice(
    source.indexOf('case "payment_intent.payment_failed"'),
    source.indexOf('case "payment_intent.canceled"'),
  );
  assert(branch.includes("retainRetryableStripeSubscriptionReservation("));
  assert(!branch.includes('"pending",\n            "failed"'));
});
