import {
  assert,
  assertEquals,
  assertRejects,
} from "https://deno.land/std@0.220.0/assert/mod.ts";
import {
  classifyStripeRefundTarget,
  resolveStripeRefundTarget,
} from "./index.ts";

function fakeStatusDb(options: {
  feeStatus?: string | null;
  subscriptionStatus?: string | null;
  errorTable?: "payments" | "subscription_payments";
}) {
  const queried: string[] = [];
  return {
    queried,
    db: {
      from(table: string) {
        queried.push(table);
        return {
          select(_columns: string) {
            const query = {
              eq(_column: string, _value: unknown) {
                return query;
              },
              maybeSingle() {
                if (options.errorTable === table) {
                  return Promise.resolve({
                    data: null,
                    error: { message: "connection reset" },
                  });
                }
                const status = table === "payments"
                  ? options.feeStatus
                  : options.subscriptionStatus;
                return Promise.resolve({
                  data: status === undefined ? null : { status },
                  error: null,
                });
              },
            };
            return query;
          },
        };
      },
    },
  };
}

Deno.test("refund before fee success is deferred for provider retry", () => {
  assertEquals(classifyStripeRefundTarget("pending", undefined), "deferred");
  assertEquals(classifyStripeRefundTarget("failed", undefined), "deferred");
});

Deno.test("refund before subscription success is deferred for provider retry", () => {
  assertEquals(classifyStripeRefundTarget(undefined, "pending"), "deferred");
  assertEquals(classifyStripeRefundTarget(undefined, "failed"), "deferred");
});

Deno.test("completed and already-refunded rows remain idempotent", () => {
  assertEquals(classifyStripeRefundTarget("completed", undefined), "fee");
  assertEquals(
    classifyStripeRefundTarget(undefined, "completed"),
    "subscription",
  );
  assertEquals(
    classifyStripeRefundTarget("refunded", undefined),
    "already-refunded",
  );
  assertEquals(
    classifyStripeRefundTarget(undefined, "refunded"),
    "already-refunded",
  );
  assertEquals(
    classifyStripeRefundTarget(undefined, "refund_required"),
    "subscription",
  );
  assertEquals(classifyStripeRefundTarget(undefined, undefined), "not-found");
});

Deno.test("resolver prioritizes an existing fee row and defers its pending refund", async () => {
  const fake = fakeStatusDb({
    feeStatus: "pending",
    subscriptionStatus: "completed",
  });
  assertEquals(
    await resolveStripeRefundTarget(fake.db, "pi_fee"),
    "deferred",
  );
  assertEquals(fake.queried, ["payments"]);
});

Deno.test("resolver finds a pending subscription only when no fee row exists", async () => {
  const fake = fakeStatusDb({ subscriptionStatus: "pending" });
  assertEquals(
    await resolveStripeRefundTarget(fake.db, "pi_subscription"),
    "deferred",
  );
  assertEquals(fake.queried, ["payments", "subscription_payments"]);
});

Deno.test("resolver fails closed on a Supabase status-read error", async () => {
  const fake = fakeStatusDb({ errorTable: "payments" });
  await assertRejects(
    () => resolveStripeRefundTarget(fake.db, "pi_error"),
    Error,
    "fee refund status lookup failed",
  );
});

Deno.test("charge.refunded resolves delivery order before recording its dedup marker", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const refundCase = src.indexOf('case "charge.refunded"');
  const resolveAt = src.indexOf("resolveStripeRefundTarget(", refundCase);
  const notFoundAt = src.indexOf(
    'refundTarget === "not-found"',
    refundCase,
  );
  const dedupAt = src.indexOf(
    "const dedupResponse = await recordDedupMarker()",
    refundCase,
  );
  assert(
    refundCase >= 0 && resolveAt > refundCase && notFoundAt > resolveAt &&
      dedupAt > notFoundAt,
    "an unmapped refund must throw before the webhook can record/ACK it",
  );
});
